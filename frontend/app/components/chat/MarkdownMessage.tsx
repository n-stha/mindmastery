
import { memo } from "react";
import ReactMarkdown from "react-markdown";
import rehypeKatex from "rehype-katex";
import rehypeHighlight from "rehype-highlight";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";

import "katex/dist/katex.min.css";
import "highlight.js/styles/github-dark.css";

type Props = {
  children: string;
};

const remarkPlugins = [remarkGfm, remarkMath];

const rehypePlugins = [
  rehypeKatex,
  rehypeHighlight,
];

const MarkdownMessage = memo(({ children }: Props) => (
  <div className="prose max-w-none break-words">
    <ReactMarkdown
      remarkPlugins={remarkPlugins}
      rehypePlugins={rehypePlugins}
    >
      {children}
    </ReactMarkdown>
  </div>
));

export default MarkdownMessage;
