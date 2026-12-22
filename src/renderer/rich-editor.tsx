import { type Editor, Extension } from '@tiptap/core';
import { EditorContent, useEditor, useEditorState } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { useLayoutEffect, useRef, useState } from 'react';
import type { Rule } from '../shared/model';
import { parseReference, plainToRich, referenceUrl, RichText, ruleSections } from './rich-text';
import { Button, Dialog, Field } from './ui';

const headingLevels = [1, 2, 3, 4, 5] as const;
type HeadingLevel = typeof headingLevels[number];

function setBlockStyle(editor: Editor, level: HeadingLevel | 0, sectionHeadings: boolean) {
  if (!level) return editor.chain().focus().setParagraph().run();
  const style = editor.chain().focus();
  if (!sectionHeadings) return style.setHeading({ level }).run();

  const { $from, $to } = editor.state.selection;
  const previous = $from.parent.type.name === 'heading' ? $from.parent.attrs : {};
  if (!$from.sameParent($to)) style.setTextSelection($from.pos);
  return style.setHeading({ level }).updateAttributes('heading', {
    sectionId: previous.sectionId ?? crypto.randomUUID(),
    outlineLevel: previous.outlineLevel ?? previous.level ?? level,
  }).run();
}

const ruleHeading = Extension.create<{ sectionHeadings: boolean }>({
  name: 'ruleHeading',
  priority: 101,
  addOptions: () => ({ sectionHeadings: false }),
  addKeyboardShortcuts() {
    return Object.fromEntries(headingLevels.map(level => [
      `Mod-Alt-${level}`, () => setBlockStyle(this.editor, level, this.options.sectionHeadings),
    ]));
  },
  addGlobalAttributes() {
    return [{
      types: ['heading'],
      attributes: {
        sectionId: {
          default: null,
          keepOnSplit: false,
          parseHTML: (element) => element.getAttribute('data-section'),
          renderHTML: ({ sectionId }) => sectionId ? { 'data-section': String(sectionId) } : {},
        },
        // Retain the section boundary when an existing heading changes visual levels.
        outlineLevel: {
          default: null,
          keepOnSplit: false,
          parseHTML: (element) => element.getAttribute('data-outline-level'),
          renderHTML: ({ outlineLevel }) => outlineLevel ? { 'data-outline-level': String(outlineLevel) } : {},
        },
      },
    }];
  },
});

const starter = StarterKit.configure({
  heading: { levels: [...headingLevels] },
  link: {
    openOnClick: false,
    autolink: false,
    linkOnPaste: false,
    isAllowedUri: (value) => Boolean(parseReference(value)),
    protocols: ['gm-rule'],
  },
});

export function RichField({ label, text, html, rules, onChange, sectionHeadings = false }: {
  label: string;
  text: string;
  html?: string | null;
  rules: Rule[];
  onChange: (text: string, html?: string) => void;
  sectionHeadings?: boolean;
}) {
  const [editing, setEditing] = useState(false);
  return <div className="rich-field">
    <div className="section-title">
      <strong>{label}</strong>
      <Button tone="ghost" onClick={() => setEditing(true)} aria-label={`Edit ${label}`}>Edit</Button>
    </div>
    {text || html ? <RichText text={text} html={html} className={label === 'Read-aloud cue' ? 'live-cue' : undefined} />
      : <small className="muted">No text yet</small>}
    {editing && <RichEditor label={label} text={text} html={html} rules={rules} sectionHeadings={sectionHeadings}
      onClose={() => setEditing(false)} onChange={onChange} />}
  </div>;
}

function RichEditor({ label, text, html, rules, onChange, onClose, sectionHeadings }: {
  label: string;
  text: string;
  html?: string | null;
  rules: Rule[];
  onChange: (text: string, html?: string) => void;
  onClose: () => void;
  sectionHeadings: boolean;
}) {
  const [picker, setPicker] = useState<{ ruleId: string; sectionId?: string }>();
  const [preview, setPreview] = useState(false);
  const returnToEditor = useRef(false);
  const [error, setError] = useState('');
  const [edited, setEdited] = useState(false);
  const editor = useEditor({
    extensions: [starter, ruleHeading.configure({ sectionHeadings })],
    content: html ?? plainToRich(text),
    editorProps: {
      attributes: { 'aria-label': label, 'aria-multiline': 'true', role: 'textbox', class: 'rich-content' },
    },
    onUpdate: () => setEdited(true),
  });
  const toolbar = useEditorState({
    editor,
    selector: ({ editor }) => ({
      bold: editor?.isActive('bold'),
      italic: editor?.isActive('italic'),
      underline: editor?.isActive('underline'),
      bullet: editor?.isActive('bulletList'),
      numbered: editor?.isActive('orderedList'),
      headingLevel: Number(editor?.getAttributes('heading').level ?? 0),
      section: Boolean(editor?.getAttributes('heading').sectionId),
      link: editor?.isActive('link'),
      undo: editor?.can().undo(),
      redo: editor?.can().redo(),
    }),
  });
  const rule = rules.find(item => item.id === picker?.ruleId);
  const sections = rule ? ruleSections(rule) : [];

  function done() {
    if (!editor) return;
    if (edited) {
      const plain = editor.getText({ blockSeparator: '\n' });
      if (plain.length > 20000) {
        setError('Keep this field to 20,000 characters or fewer.');
        return;
      }
      onChange(plain, editor.isEmpty ? undefined : editor.getHTML());
    }
    onClose();
  }

  useLayoutEffect(() => {
    if (picker || !returnToEditor.current) return;
    returnToEditor.current = false;
    editor?.view.focus();
  }, [editor, picker]);

  function closePicker() {
    returnToEditor.current = true;
    setPicker(undefined);
  }

  function applyLink() {
    if (!editor || !picker || !rule) return;
    const href = referenceUrl(picker);
    if (editor.state.selection.empty && !toolbar?.link) {
      const label = sections.find(item => item.id === picker.sectionId)?.title ?? rule.name;
      editor.chain().focus().insertContent({ type: 'text', text: label, marks: [{ type: 'link', attrs: { href } }] }).run();
    } else {
      editor.chain().focus().extendMarkRange('link').setLink({ href }).run();
    }
    closePicker();
  }

  return <Dialog label={`Edit ${label}`} onClose={picker ? closePicker : onClose} className="rich-editor-dialog">
    <div className="rich-editor" onKeyDownCapture={event => {
      if (picker && event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        closePicker();
      }
    }}>
      <div className="section-title"><h2>{label}</h2>
        <Button aria-pressed={preview} disabled={Boolean(picker)}
          onClick={() => setPreview(value => !value)}>{preview ? 'Edit text' : 'Live preview'}</Button>
      </div>
      {editor && <>
        <div hidden={preview} className="rich-editor-main">
          <div role="group" aria-label="Text formatting" className="btn-row rich-toolbar">
            <select aria-label="Text style" value={toolbar?.headingLevel ?? 0}
              onChange={event => setBlockStyle(editor, Number(event.target.value) as HeadingLevel | 0, sectionHeadings)}>
              <option value={0}>Paragraph</option>
              {headingLevels.map(level => <option key={level} value={level}>Heading {level}</option>)}
            </select>
            <Button aria-pressed={toolbar?.bold} onClick={() => editor.chain().focus().toggleBold().run()}><strong>Bold</strong></Button>
            <Button aria-pressed={toolbar?.italic} onClick={() => editor.chain().focus().toggleItalic().run()}><em>Italic</em></Button>
            <Button aria-pressed={toolbar?.underline} onClick={() => editor.chain().focus().toggleUnderline().run()}><u>Underline</u></Button>
            <Button aria-pressed={toolbar?.bullet} onClick={() => editor.chain().focus().toggleBulletList().run()}>Bullets</Button>
            <Button aria-pressed={toolbar?.numbered} onClick={() => editor.chain().focus().toggleOrderedList().run()}>Numbered list</Button>
            <Button onClick={() => editor.chain().focus().setHorizontalRule().run()}>Horizontal line</Button>
            <Button disabled={!rules.length} aria-expanded={Boolean(picker)} onClick={() => {
              setPicker(parseReference(editor.getAttributes('link').href ?? '') ?? { ruleId: rules[0].id });
            }}>{toolbar?.link ? 'Edit reference' : 'Link to reference'}</Button>
            {toolbar?.link && <Button onClick={() => editor.chain().focus().extendMarkRange('link').unsetLink().run()}>Remove link</Button>}
            <Button disabled={!toolbar?.undo} onClick={() => editor.chain().focus().undo().run()}>Undo</Button>
            <Button disabled={!toolbar?.redo} onClick={() => editor.chain().focus().redo().run()}>Redo</Button>
            {sectionHeadings && toolbar?.section && <small className="muted">Rule section</small>}
          </div>
          {picker && <div className="card stack rich-link-picker">
            <Field label="Rule">
              <select autoFocus value={picker.ruleId} onChange={event => setPicker({ ruleId: event.target.value })}>
                {rules.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
            </Field>
            {sections.length > 0 && <Field label="Section">
              <select value={picker.sectionId ?? ''} onChange={event => setPicker({ ...picker, sectionId: event.target.value || undefined })}>
                <option value="">Whole rule</option>
                {sections.map(section => <option key={section.id} value={section.id}>{section.title}</option>)}
              </select>
            </Field>}
            <div className="btn-row">
              <Button tone="primary" disabled={!rule} onClick={applyLink}>Apply link</Button>
              <Button onClick={closePicker}>Cancel link</Button>
            </div>
          </div>}
          <EditorContent editor={editor} className="rich-editable" />
        </div>
        {preview && <div className="rich-editor-preview live-step" tabIndex={0} aria-label="Live preview">
          <RichText text={editor.getText()} html={editor.getHTML()} className={label === 'Read-aloud cue' ? 'live-cue' : ''} />
        </div>}
      </>}
      {error && <p role="alert" className="error">{error}</p>}
      <div className="btn-row">
        <Button tone="primary" onClick={done}>Done</Button>
        <Button onClick={onClose}>Cancel</Button>
      </div>
    </div>
  </Dialog>;
}
