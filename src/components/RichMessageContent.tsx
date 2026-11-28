import React from 'react';
import { MathDisplay } from './MathDisplay';

interface RichMessageContentProps {
  text: string;
}

function renderInlineFormatting(segment: string, keyPrefix: string): React.ReactNode[] {
  // Handle inline LaTeX ($...$, \(...\)), inline code (`...`), and **bold**
  const tokenRe = /(\$[^$\n]+\$|\\\([^)]+\\\)|`[^`\n]+`|\*\*[^*\n]+\*\*)/g;
  const parts = segment.split(tokenRe);

  return parts.map((part, idx) => {
    const key = `${keyPrefix}-${idx}`;
    if (part.startsWith('$') && part.endsWith('$') && part.length > 2) {
      return (
        <span
          key={key}
          className="inline-flex items-center px-1.5 py-0.5 mx-0.5 rounded-md bg-[#EAF7EE]/80 dark:bg-[#153422]/80 text-[#0C3B18] dark:text-[#8FE0A5] border border-[#21A038]/20"
        >
          <MathDisplay math={part.slice(1, -1)} inline={true} />
        </span>
      );
    }
    if (part.startsWith('\\(') && part.endsWith('\\)') && part.length > 4) {
      return (
        <span
          key={key}
          className="inline-flex items-center px-1.5 py-0.5 mx-0.5 rounded-md bg-[#EAF7EE]/80 dark:bg-[#153422]/80 text-[#0C3B18] dark:text-[#8FE0A5] border border-[#21A038]/20"
        >
          <MathDisplay math={part.slice(2, -2)} inline={true} />
        </span>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={key}
          className="px-1.5 py-0.5 mx-0.5 rounded-md bg-gray-100 dark:bg-[#222831] text-[#0284C7] dark:text-[#7DD3FC] font-mono text-xs"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={key} className="font-semibold text-gray-900 dark:text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={key}>{part}</React.Fragment>;
  });
}

export const RichMessageContent: React.FC<RichMessageContentProps> = ({ text }) => {
  const cleanedText = text.replace(/<br\s*\/?>/gi, '\n').replace(/(\?\s*){2,}$/, '?');
  // Split out fenced code/array blocks ```...``` and display math $$...$$ or \[...\]
  const blockRe = /(```[\s\S]*?```|\$\$[\s\S]*?\$\$|\\\[[\s\S]*?\\\])/g;
  const blocks = cleanedText.split(blockRe);

  return (
    <div className="space-y-2 leading-relaxed">
      {blocks.map((block, bIdx) => {
        if (!block) return null;

        // Fenced code / array block
        if (block.startsWith('```') && block.endsWith('```')) {
          const inner = block.slice(3, -3).replace(/^[a-z]+\n/i, '').trim();
          const nums = inner.split(/[\s,]+/).filter(Boolean);
          const isNumericArray = nums.length >= 2 && nums.every((n) => /^-?\d+$/.test(n));

          if (isNumericArray) {
            return (
              <div
                key={bIdx}
                className="flex flex-wrap items-center gap-1.5 p-2.5 rounded-xl bg-[#F4F8F5] dark:bg-[#0F161D] border border-[#21A038]/20"
              >
                {nums.map((val, nIdx) => (
                  <div
                    key={nIdx}
                    className="min-w-8 h-8 px-2 rounded-lg bg-white dark:bg-[#161B22] border border-gray-200 dark:border-[#2A333E] flex items-center justify-center font-mono text-xs font-bold text-gray-800 dark:text-gray-100 shadow-2xs"
                  >
                    {val}
                  </div>
                ))}
              </div>
            );
          }

          return (
            <pre
              key={bIdx}
              className="p-3 rounded-xl bg-gray-900 text-gray-100 font-mono text-xs overflow-x-auto"
            >
              {inner}
            </pre>
          );
        }

        // Display math block $$...$$ or \[...\]
        if (
          (block.startsWith('$$') && block.endsWith('$$')) ||
          (block.startsWith('\\[') && block.endsWith('\\]'))
        ) {
          const math = block.slice(2, -2).trim();
          return (
            <div
              key={bIdx}
              className="my-1.5 px-3 py-2 rounded-xl bg-[#EAF7EE]/60 dark:bg-[#153422]/50 border border-[#21A038]/20 text-center overflow-x-auto"
            >
              <MathDisplay math={math} inline={false} />
            </div>
          );
        }

        // Regular text with newlines & inline formatting
        const lines = block.split('\n');
        return (
          <div key={bIdx} className="space-y-1">
            {lines.map((line, lIdx) => (
              <p key={lIdx} className="whitespace-pre-wrap">{renderInlineFormatting(line, `${bIdx}-${lIdx}`)}</p>
            ))}
          </div>
        );
      })}
    </div>
  );
};
