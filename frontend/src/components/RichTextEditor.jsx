import React, { useEffect } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Link from "@tiptap/extension-link";
import Image from "@tiptap/extension-image";
import Placeholder from "@tiptap/extension-placeholder";
import {
  Bold,
  Italic,
  Heading1,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  Link2,
  ImagePlus,
  Undo,
  Redo,
  Quote,
} from "lucide-react";

export default function RichTextEditor({ value, onChange, placeholder = "Start writing..." }) {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading: { levels: [1, 2, 3] } }),
      Link.configure({ openOnClick: false, HTMLAttributes: { class: "text-brand-red underline" } }),
      Image.configure({ HTMLAttributes: { class: "rounded my-4" } }),
      Placeholder.configure({ placeholder }),
    ],
    content: value || "",
    onUpdate: ({ editor: ed }) => onChange && onChange(ed.getHTML()),
    editorProps: {
      attributes: {
        class:
          "prose max-w-none min-h-[320px] p-4 focus:outline-none text-coal-900 " +
          "prose-headings:font-serif prose-headings:text-coal-900 prose-a:text-brand-red " +
          "prose-strong:text-coal-900 prose-img:rounded",
      },
    },
  });

  useEffect(() => {
    if (editor && value !== undefined && value !== editor.getHTML()) {
      editor.commands.setContent(value || "", false);
    }
  }, [value, editor]);

  const addLink = () => {
    if (!editor) return;
    const url = window.prompt("Enter URL (use / prefix for internal links, e.g., /blog/other-article)");
    if (!url) return;
    if (url === "") editor.chain().focus().extendMarkRange("link").unsetLink().run();
    else editor.chain().focus().extendMarkRange("link").setLink({ href: url }).run();
  };

  const addImage = () => {
    if (!editor) return;
    const url = window.prompt("Image URL (or paste base64 data URL)");
    if (!url) return;
    editor.chain().focus().setImage({ src: url }).run();
  };

  if (!editor) return null;

  return (
    <div className="border border-coal-900/15 bg-ivory">
      <div className="flex flex-wrap gap-1 p-2 border-b border-coal-900/10 bg-cream-100/60">
        <ToolbarButton onClick={() => editor.chain().focus().toggleBold().run()} active={editor.isActive("bold")} title="Bold">
          <Bold size={15} />
        </ToolbarButton>
        <ToolbarButton onClick={() => editor.chain().focus().toggleItalic().run()} active={editor.isActive("italic")} title="Italic">
          <Italic size={15} />
        </ToolbarButton>
        <span className="w-px bg-coal-900/10 mx-1" />
        <ToolbarButton onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()} active={editor.isActive("heading", { level: 1 })} title="H1">
          <Heading1 size={15} />
        </ToolbarButton>
        <ToolbarButton onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()} active={editor.isActive("heading", { level: 2 })} title="H2">
          <Heading2 size={15} />
        </ToolbarButton>
        <ToolbarButton onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()} active={editor.isActive("heading", { level: 3 })} title="H3">
          <Heading3 size={15} />
        </ToolbarButton>
        <span className="w-px bg-coal-900/10 mx-1" />
        <ToolbarButton onClick={() => editor.chain().focus().toggleBulletList().run()} active={editor.isActive("bulletList")} title="Bullet list">
          <List size={15} />
        </ToolbarButton>
        <ToolbarButton onClick={() => editor.chain().focus().toggleOrderedList().run()} active={editor.isActive("orderedList")} title="Numbered list">
          <ListOrdered size={15} />
        </ToolbarButton>
        <ToolbarButton onClick={() => editor.chain().focus().toggleBlockquote().run()} active={editor.isActive("blockquote")} title="Quote">
          <Quote size={15} />
        </ToolbarButton>
        <span className="w-px bg-coal-900/10 mx-1" />
        <ToolbarButton onClick={addLink} active={editor.isActive("link")} title="Link (internal or external)">
          <Link2 size={15} />
        </ToolbarButton>
        <ToolbarButton onClick={addImage} title="Image">
          <ImagePlus size={15} />
        </ToolbarButton>
        <span className="w-px bg-coal-900/10 mx-1" />
        <ToolbarButton onClick={() => editor.chain().focus().undo().run()} title="Undo">
          <Undo size={15} />
        </ToolbarButton>
        <ToolbarButton onClick={() => editor.chain().focus().redo().run()} title="Redo">
          <Redo size={15} />
        </ToolbarButton>
      </div>
      <EditorContent editor={editor} />
    </div>
  );
}

function ToolbarButton({ onClick, active, title, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      className={`w-9 h-9 flex items-center justify-center border transition-colors ${
        active
          ? "bg-brand-red text-white border-brand-red"
          : "bg-ivory text-coal-800 border-coal-900/15 hover:border-brand-red hover:text-brand-red"
      }`}
    >
      {children}
    </button>
  );
}
