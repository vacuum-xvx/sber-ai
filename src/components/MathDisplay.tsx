import React, { useMemo } from 'react';
import katex from 'katex';

interface MathDisplayProps {
  math: string;
  inline?: boolean;
  className?: string;
}

export const MathDisplay: React.FC<MathDisplayProps> = ({
  math,
  inline = true,
  className = '',
}) => {
  const html = useMemo(() => {
    try {
      return katex.renderToString(math, {
        throwOnError: false,
        displayMode: !inline,
      });
    } catch {
      return null;
    }
  }, [math, inline]);

  if (html === null) return <span className={className}>{math}</span>;

  return (
    <span
      className={`inline-math inline-block max-w-full overflow-x-auto align-middle font-serif ${className}`}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
};

/**
 * Helper to render text with mixed $ ... $ LaTeX formulas
 */
export const FormattedMathText: React.FC<{ text: string; className?: string }> = ({
  text,
  className = '',
}) => {
  const parts = useMemo(() => {
    // Split by $...$
    const regex = /(\$[^$]+\$)/g;
    return text.split(regex);
  }, [text]);

  return (
    <span className={className}>
      {parts.map((part, i) => {
        if (part.startsWith('$') && part.endsWith('$') && part.length > 2) {
          const formula = part.slice(1, -1);
          return <MathDisplay key={i} math={formula} inline={true} />;
        }
        return <React.Fragment key={i}>{part}</React.Fragment>;
      })}
    </span>
  );
};
