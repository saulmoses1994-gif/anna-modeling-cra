"use client";

import React, { useEffect, useState } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import { Node, mergeAttributes } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import Link from "@tiptap/extension-link";
import Image from "@tiptap/extension-image";
import Placeholder from "@tiptap/extension-placeholder";
import { Table } from "@tiptap/extension-table";
import { TableRow } from "@tiptap/extension-table-row";
import { TableHeader } from "@tiptap/extension-table-header";
import { TableCell } from "@tiptap/extension-table-cell";
import {
  Bold,
  Italic,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  Link2,
  ImagePlus,
  Undo,
  Redo,
  Quote,
  Table as TableIcon,
  Info,
  AlertTriangle,
  CheckCircle2,
  Library,
} from "lucide-react";
import { apiClient } from "@/src/lib/api";
import { toast } from "sonner";

// Custom node: a "callout" block.
//   HTML: <div class="callout callout-{tone}"><p>...</p></div>
//   tones: info | warn | success
const Callout = Node.create({
  name: "callout",
  group: "block",
  content: "block+",
  defining: true,
  addAttributes() {
    return {
      tone: {
        default: "info",
        parseHTML: (el) => el.getAttribute("data-tone") || "info",
        renderHTML: (attrs) => ({
          "data-tone": attrs.tone,
          class: `callout callout-${attrs.tone}`,
        }),
      },
    };
  },
  parseHTML() {
    return [{ tag: "div.callout" }];
  },
  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes(HTMLAttributes), 0];
  },
});

export default function RichTextEditor({ value, onChange, placeholder = "Start writing..." }) {
  const [snippetsOpen, setSnippetsOpen] = useState(false);
  const [snippets, setSnippets] = useState([]);
  const [snippetsLoading, setSnippetsLoading] = useState(false);
  const [newSnippet, setNewSnippet] = useState({ title: "", html: "" });

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading: { levels: [2, 3] } }),
      Link.configure({ openOnClick: false, HTMLAttributes: { class: "text-brand-red underline" } }),
      Image.configure({ HTMLAttributes: { class: "rounded my-4" } }),
      Placeholder.configure({ placeholder }),
      Table.configure({ resizable: true, HTMLAttributes: { class: "editor-table" } }),
      TableRow,
      TableHeader,
      TableCell,
      Callout,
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

  const openSnippets = async () => {
    setSnippetsOpen(true);
    setSnippetsLoading(true);
    try {
      const r = await apiClient.get("/admin/blog/snippets");
      setSnippets(r.data || []);
    } catch {
      toast.error("Failed to load reusable blocks");
    } finally { setSnippetsLoading(false); }
  };

  const insertSnippet = (html) => {
    if (!editor || !html) return;
    editor.chain().focus().insertContent(html).run();
    setSnippetsOpen(false);
  };

  const saveSnippet = async () => {
    if (!newSnippet.title.trim() || !newSnippet.html.trim()) {
      toast.error("Title and HTML are required.");
      return;
    }
    try {
      const r = await apiClient.post("/admin/blog/snippets", newSnippet);
      setSnippets([r.data, ...snippets]);
      setNewSnippet({ title: "", html: "" });
      toast.success("Reusable block saved");
    } catch {
      toast.error("Save failed");
    }
  };

  const captureSelectionAsSnippet = () => {
    if (!editor) return;
    const { from, to, empty } = editor.state.selection;
    if (empty) {
      toast.error("Select some content first, then save it as a reusable block.");
      return;
    }
    const html = editor.state.doc.cut(from, to).content;
    // Turn the ProseMirror fragment back into HTML by using a temporary editor state serializer
    const tmp = document.createElement("div");
    // Use editor.view.serializeForClipboard to get real HTML
    const slice = editor.state.doc.slice(from, to);
    const dom = editor.view.serializeForClipboard(slice).dom;
    tmp.appendChild(dom);
    setNewSnippet((s) => ({ ...s, html: tmp.innerHTML }));
    setSnippetsOpen(true);
    toast.info("Selection captured — give it a title and Save.");
  };

  const deleteSnippet = async (sid) => {
    try {
      await apiClient.delete(`/admin/blog/snippets/${sid}`);
      setSnippets((prev) => prev.filter((s) => s.id !== sid));
    } catch { toast.error("Delete failed"); }
  };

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

  const addTable = () => {
    if (!editor) return;
    editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run();
  };

  const toggleCallout = (tone) => {
    if (!editor) return;
    // Wrap current block as a callout, or unwrap if already one of the same tone.
    if (editor.isActive("callout", { tone })) {
      editor.chain().focus().lift("callout").run();
    } else if (editor.isActive("callout")) {
      editor.chain().focus().updateAttributes("callout", { tone }).run();
    } else {
      editor.chain().focus().wrapIn("callout", { tone }).run();
    }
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
        <ToolbarButton onClick={() => toggleCallout("info")} active={editor.isActive("callout", { tone: "info" })} title="Info callout">
          <Info size={15} />
        </ToolbarButton>
        <ToolbarButton onClick={() => toggleCallout("warn")} active={editor.isActive("callout", { tone: "warn" })} title="Warning callout">
          <AlertTriangle size={15} />
        </ToolbarButton>
        <ToolbarButton onClick={() => toggleCallout("success")} active={editor.isActive("callout", { tone: "success" })} title="Success callout">
          <CheckCircle2 size={15} />
        </ToolbarButton>
        <span className="w-px bg-coal-900/10 mx-1" />
        <ToolbarButton onClick={addTable} title="Insert table (3 × 3)">
          <TableIcon size={15} />
        </ToolbarButton>
        <ToolbarButton onClick={addLink} active={editor.isActive("link")} title="Link (internal or external)">
          <Link2 size={15} />
        </ToolbarButton>
        <ToolbarButton onClick={addImage} title="Image">
          <ImagePlus size={15} />
        </ToolbarButton>
        <span className="w-px bg-coal-900/10 mx-1" />
        <ToolbarButton onClick={openSnippets} title="Reusable blocks">
          <Library size={15} />
        </ToolbarButton>
        <ToolbarButton onClick={captureSelectionAsSnippet} title="Save selection as reusable block">
          <span className="text-[10px] font-semibold">+B</span>
        </ToolbarButton>
        <span className="w-px bg-coal-900/10 mx-1" />
        <ToolbarButton onClick={() => editor.chain().focus().undo().run()} title="Undo">
          <Undo size={15} />
        </ToolbarButton>
        <ToolbarButton onClick={() => editor.chain().focus().redo().run()} title="Redo">
          <Redo size={15} />
        </ToolbarButton>
      </div>

      {/* Editor-only visual for table + callouts */}
      <style>{`
        .ProseMirror table.editor-table { border-collapse: collapse; width: 100%; margin: 1rem 0; }
        .ProseMirror table.editor-table td, .ProseMirror table.editor-table th {
          border: 1px solid rgba(26,20,16,0.2); padding: 0.5rem; vertical-align: top; min-width: 3rem;
        }
        .ProseMirror table.editor-table th { background: #F5EFE3; font-weight: 600; text-align: left; }
        .ProseMirror .callout {
          border-left: 3px solid; padding: 1rem 1.25rem; margin: 1rem 0; background: #FAF6EE;
        }
        .ProseMirror .callout.callout-info { border-color: #4A6FA5; background: #EDF2F9; }
        .ProseMirror .callout.callout-warn { border-color: #B58900; background: #FCF6E6; }
        .ProseMirror .callout.callout-success { border-color: #2E7D5B; background: #EAF5EF; }
        .ProseMirror .callout > *:first-child { margin-top: 0; }
        .ProseMirror .callout > *:last-child { margin-bottom: 0; }
      `}</style>

      <EditorContent editor={editor} />

      {snippetsOpen && (
        <div
          data-testid="snippets-overlay"
          className="fixed inset-0 bg-black/50 z-[55] flex items-center justify-center p-6"
          onClick={() => setSnippetsOpen(false)}
        >
          <div
            data-testid="snippets-modal"
            className="bg-ivory w-full max-w-2xl max-h-[85vh] overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-coal-900/10 flex items-center justify-between">
              <h3 className="font-serif text-2xl">Reusable Blocks</h3>
              <button onClick={() => setSnippetsOpen(false)} className="w-8 h-8 flex items-center justify-center hover:bg-coal-900/5">×</button>
            </div>
            <div className="overflow-y-auto p-6 space-y-4">
              <div className="border border-coal-900/10 p-4 bg-cream-50">
                <div className="text-[10px] uppercase tracking-[0.28em] text-coal-600 mb-2">Save a new block</div>
                <input
                  value={newSnippet.title}
                  onChange={(e) => setNewSnippet((s) => ({ ...s, title: e.target.value }))}
                  placeholder="Title, e.g. Contact CTA"
                  data-testid="new-snippet-title"
                  className="w-full bg-transparent border-0 border-b border-coal-900/20 focus:border-brand-red px-0 py-2 focus:outline-none mb-2"
                />
                <textarea
                  value={newSnippet.html}
                  onChange={(e) => setNewSnippet((s) => ({ ...s, html: e.target.value }))}
                  rows={4}
                  placeholder='HTML of the block, e.g. <p><a class="cta-button" href="/#apply">Apply now</a></p>'
                  data-testid="new-snippet-html"
                  className="w-full bg-ivory border border-coal-900/15 p-2 text-sm font-mono focus:outline-none focus:border-brand-red resize-none"
                />
                <div className="mt-2 flex justify-end">
                  <button
                    onClick={saveSnippet}
                    data-testid="save-snippet-btn"
                    className="px-3 py-1.5 bg-coal-900 hover:bg-brand-red text-white uppercase tracking-[0.24em] text-[10px]"
                  >
                    Save Block
                  </button>
                </div>
              </div>

              <div>
                <div className="text-[10px] uppercase tracking-[0.28em] text-coal-600 mb-2">Insert an existing block</div>
                {snippetsLoading ? <p className="text-sm text-coal-600">Loading…</p> : snippets.length === 0 ? (
                  <p className="text-sm text-coal-600">No reusable blocks yet. Save your first one above.</p>
                ) : (
                  <ul className="space-y-2">
                    {snippets.map((s) => (
                      <li key={s.id} className="border border-coal-900/10 p-3 flex items-start justify-between gap-3 bg-cream-50">
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-medium">{s.title}</div>
                          <div className="text-xs text-coal-600 truncate">{s.html.replace(/<[^>]+>/g, " ").slice(0, 90)}…</div>
                        </div>
                        <div className="flex gap-2 shrink-0">
                          <button
                            onClick={() => insertSnippet(s.html)}
                            data-testid={`insert-snippet-${s.id}`}
                            className="px-3 py-1.5 bg-coal-900 hover:bg-brand-red text-white uppercase tracking-[0.24em] text-[10px]"
                          >
                            Insert
                          </button>
                          <button
                            onClick={() => deleteSnippet(s.id)}
                            className="px-2 py-1.5 text-coal-600 hover:text-brand-red text-[10px] uppercase tracking-[0.24em]"
                          >
                            Del
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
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
