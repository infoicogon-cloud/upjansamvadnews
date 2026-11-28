import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Image from '@tiptap/extension-image';
import TextAlign from '@tiptap/extension-text-align';
import Placeholder from '@tiptap/extension-placeholder';
import { useEffect, useRef, useState } from 'react';
import { Bold, Italic, Underline, Strikethrough, Heading2, Heading3, List, ListOrdered, Quote, Link2, ImagePlus, AlignLeft, AlignCenter, AlignRight, Undo2, Redo2, Minus, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { uploadImage, errMsg, mediaUrl } from '../../lib/api';
import { cx, Modal, Button, Input } from '../ui';

export default function RichEditor({ value, onChange, placeholder = 'पूरी ख़बर यहां लिखें…' }) {
  const fileRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');
  const lastHtml = useRef(value || '');
  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading: { levels: [2, 3] }, link: { openOnClick: false, autolink: true } }),
      Image.configure({ inline: false }),
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      Placeholder.configure({ placeholder }),
    ],
    content: value || '',
    onUpdate: ({ editor: ed }) => {
      const html = ed.getHTML();
      lastHtml.current = html;
      onChange(html);
    },
    editorProps: { attributes: { class: 'prose-news px-4 py-3 focus:outline-none' } },
  });
  // Only push content into the editor when it changed from outside (e.g. a reloaded article)
  useEffect(() => {
    if (!editor || editor.isDestroyed || value === undefined || value === lastHtml.current) return;
    lastHtml.current = value || '';
    editor.commands.setContent(value || '', { emitUpdate: false });
  }, [value, editor]);
  if (!editor || editor.isDestroyed) return null;

  const addImage = async (file) => {
    if (!file) return;
    setBusy(true);
    try {
      const url = await uploadImage(file);
      editor.chain().focus().setImage({ src: mediaUrl(url), alt: '' }).run();
    } catch (e) {
      toast.error(errMsg(e, 'Image upload failed'));
    } finally {
      setBusy(false);
      fileRef.current.value = '';
    }
  };

  const B = ({ on, active, icon: Icon, label }) => (
    <button type="button" onClick={on} aria-label={label} title={label} aria-pressed={active}
      className={cx('rounded p-1.5 hover:bg-white', active ? 'bg-white text-brand shadow-sm' : 'text-ink-2')}><Icon className="size-[18px]" /></button>
  );
  const c = () => editor.chain().focus();

  return (
    <div className="overflow-hidden rounded-md border border-line bg-white focus-within:border-brand">
      <div className="flex flex-wrap items-center gap-0.5 border-b border-line bg-mist px-2 py-1.5">
        <B on={() => c().toggleBold().run()} active={editor.isActive('bold')} icon={Bold} label="Bold" />
        <B on={() => c().toggleItalic().run()} active={editor.isActive('italic')} icon={Italic} label="Italic" />
        <B on={() => c().toggleUnderline().run()} active={editor.isActive('underline')} icon={Underline} label="Underline" />
        <B on={() => c().toggleStrike().run()} active={editor.isActive('strike')} icon={Strikethrough} label="Strikethrough" />
        <span className="mx-1 h-5 w-px bg-line" />
        <B on={() => c().toggleHeading({ level: 2 }).run()} active={editor.isActive('heading', { level: 2 })} icon={Heading2} label="Heading" />
        <B on={() => c().toggleHeading({ level: 3 }).run()} active={editor.isActive('heading', { level: 3 })} icon={Heading3} label="Sub heading" />
        <B on={() => c().toggleBulletList().run()} active={editor.isActive('bulletList')} icon={List} label="Bullet list" />
        <B on={() => c().toggleOrderedList().run()} active={editor.isActive('orderedList')} icon={ListOrdered} label="Numbered list" />
        <B on={() => c().toggleBlockquote().run()} active={editor.isActive('blockquote')} icon={Quote} label="Quote" />
        <B on={() => c().setHorizontalRule().run()} icon={Minus} label="Divider" />
        <span className="mx-1 h-5 w-px bg-line" />
        <B on={() => c().setTextAlign('left').run()} active={editor.isActive({ textAlign: 'left' })} icon={AlignLeft} label="Align left" />
        <B on={() => c().setTextAlign('center').run()} active={editor.isActive({ textAlign: 'center' })} icon={AlignCenter} label="Align center" />
        <B on={() => c().setTextAlign('right').run()} active={editor.isActive({ textAlign: 'right' })} icon={AlignRight} label="Align right" />
        <span className="mx-1 h-5 w-px bg-line" />
        <B on={() => { setLinkUrl(editor.getAttributes('link').href || ''); setLinkOpen(true); }} active={editor.isActive('link')} icon={Link2} label="Link" />
        <button type="button" onClick={() => fileRef.current?.click()} className="rounded p-1.5 text-ink-2 hover:bg-white" aria-label="Insert image" title="Insert image">
          {busy ? <Loader2 className="size-[18px] animate-spin" /> : <ImagePlus className="size-[18px]" />}
        </button>
        <span className="ml-auto" />
        <B on={() => c().undo().run()} icon={Undo2} label="Undo" />
        <B on={() => c().redo().run()} icon={Redo2} label="Redo" />
        <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => addImage(e.target.files?.[0])} />
      </div>
      <EditorContent editor={editor} />
      <Modal open={linkOpen} onClose={() => setLinkOpen(false)} title="Add link" size="sm"
        footer={<>
          {editor.isActive('link') && <Button variant="danger" onClick={() => { c().unsetLink().run(); setLinkOpen(false); }}>Remove link</Button>}
          <Button onClick={() => { if (linkUrl) c().extendMarkRange('link').setLink({ href: linkUrl }).run(); setLinkOpen(false); }}>Apply</Button>
        </>}>
        <Input label="URL" placeholder="https://" value={linkUrl} onChange={(e) => setLinkUrl(e.target.value)} />
      </Modal>
    </div>
  );
}
