import { expect, test } from "@playwright/test";

test("создание аккаунта открывает рабочее пространство и показывает ссылку привязки", async ({ page }) => {
  let signedIn = false;
  let linked = false;
  const link = "https://t.me/SBER_tutorbot?start=link_demo";

  await page.route("**/tutor-api/workspace", (route) => signedIn
    ? route.fulfill({ json: {
      username: "learner", linked, subject: "math", phase: "verification", progress: null,
      turns: [{ update_id: 1, student_text: "Пифагоровы штаны", reply: "Какая сторона напротив прямого угла?" }],
    } })
    : route.fulfill({ status: 401, json: { error: "Войди в аккаунт." } }));
  await page.route("**/tutor-api/signup", async (route) => {
    expect(route.request().postDataJSON().username).toBe("learner");
    signedIn = true;
    await route.fulfill({ json: { username: "learner" } });
  });
  await page.route("**/tutor-api/code", (route) => route.fulfill({ json: { url: link } }));

  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Войти в Aporia" })).toBeVisible();
  await page.getByRole("button", { name: "Создать аккаунт" }).click();
  await page.getByLabel("Логин").fill("learner");
  await page.getByLabel("Пароль").fill("example-test-password");
  await page.getByRole("button", { name: "Создать аккаунт" }).click();
  await expect(page.getByRole("heading", { name: "Учебный разбор" })).toBeVisible();
  await expect(page.getByRole("log")).toContainText("Какая сторона напротив прямого угла?");
  await expect(page.getByText("Проверка решения", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Привязать Telegram" }).click();
  await expect(page.getByRole("link", { name: "Открыть Telegram" })).toHaveAttribute("href", link);
  linked = true;
  await expect(page.getByText("Аккаунт привязан", { exact: true })).toBeVisible();
});

test("мобильный диалог показывает новый ход и не выезжает за пределы экрана", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  let turns: object[] = [];
  await page.route("**/tutor-api/workspace", (route) => route.fulfill({ json: {
    username: "learner", linked: true, subject: "physics", phase: "active", progress: null, turns,
  } }));
  await page.route("**/tutor-api/turn", (route) => {
    const student_text: string = route.request().postDataJSON().text;
    turns = [{ update_id: 7, student_text, reply: "Какие силы отметишь на своей схеме?" }];
    return route.fulfill({ json: { reply: "Какие силы отметишь на своей схеме?" } });
  });
  await page.goto("/");
  await page.getByLabel("Твоя реплика").fill("Рассмотрим наклонную плоскость");
  await page.getByRole("button", { name: "Отправить" }).click();
  await expect(page.getByRole("log")).toContainText("Какие силы отметишь на своей схеме?");
  await expect(page.getByLabel("Твоя реплика")).toHaveValue("");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});
