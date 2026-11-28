import base64
from binascii import Error
from io import BytesIO
from zipfile import BadZipFile, ZipFile

from app.contracts.personal_learning import MAX_FILE_BYTES, Material
from app.core.errors import AppError, ValidationAppError
from app.core.personal_learning_ai import Attachment

_FORMATS = {
    "application/pdf": ("pdf", b"%PDF-"),
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document": (
        "docx",
        b"PK\x03\x04",
    ),
    "text/plain": ("txt", b""),
    "image/jpeg": ("jpg", b"\xff\xd8\xff"),
    "image/png": ("png", b"\x89PNG\r\n\x1a\n"),
}


def _check_document(extension: str, content: bytes) -> None:
    if extension == "txt":
        text = content.decode("utf-8-sig")
        if not text.strip() or "\x00" in text:
            raise ValueError
    if extension == "docx":
        with ZipFile(BytesIO(content)) as archive:
            entries = archive.infolist()
            if (
                len(entries) > 2000
                or sum(entry.file_size for entry in entries) > 50 * 1024 * 1024
                or any(entry.flag_bits & 1 for entry in entries)
                or "word/document.xml" not in archive.namelist()
            ):
                raise ValueError


def decode_material(material: Material | None) -> Attachment | None:
    if material is None:
        return None
    try:
        content = base64.b64decode(material.data, validate=True)
    except (Error, ValueError):
        raise ValidationAppError("Не удалось прочитать вложение.") from None
    if len(content) > MAX_FILE_BYTES:
        raise AppError("Файл больше 10 МБ.", status_code=413, code="material_too_large")
    extension, signature = _FORMATS[material.content_type]
    try:
        if not content or not content.startswith(signature):
            raise ValueError
        _check_document(extension, content)
    except (BadZipFile, ValueError):
        raise ValidationAppError(
            "Файл повреждён или не соответствует выбранному формату."
        ) from None
    return f"material.{extension}", content, material.content_type
