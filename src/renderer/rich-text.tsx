import { createElement, type ReactNode } from 'react';
import type { Rule } from '../shared/model';

export type RuleReference = { ruleId: string; sectionId?: string };

const referencePattern = /^gm-rule:([a-zA-Z0-9][a-zA-Z0-9_-]{0,95})(?:#([a-zA-Z0-9][a-zA-Z0-9_-]{0,95}))?$/;
type OpenReference = (reference: RuleReference, control: HTMLButtonElement) => void;

const headings = 'h1,h2,h3,h4,h5';
const supported = new Set(['p', ...headings.split(','), 'ul', 'ol', 'li', 'strong', 'em', 'br', 'blockquote', 's', 'code', 'pre', 'hr', 'u']);
const omit = new Set(['script', 'style', 'iframe', 'object', 'svg', 'template']);

export function referenceUrl(reference: RuleReference) {
  return `gm-rule:${reference.ruleId}${reference.sectionId ? '#' + reference.sectionId : ''}`;
}

export function parseReference(url: string) {
  const match = referencePattern.exec(url);
  return match ? { ruleId: match[1], sectionId: match[2] } : undefined;
}

function richContent(html: string) {
  const template = document.createElement('template');
  template.innerHTML = html;
  return template.content;
}

export function plainToRich(text: string) {
  return text ? text.split(/\r?\n/).map(line => {
    const escaped = line.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
    return `<p>${escaped}</p>`;
  }).join('') : '<p></p>';
}

export function ruleSections(rule: Rule) {
  if (!rule.rich) return [];
  return Array.from(richContent(rule.rich).querySelectorAll<HTMLElement>('[data-section]:is(h1,h2,h3,h4,h5)'))
    .flatMap(heading => {
      const id = heading.dataset.section;
      const title = heading.textContent?.trim();
      return id && title ? [{ id, title }] : [];
    });
}

export function exactRuleSection(rule: Rule, id: string) {
  if (!rule.rich) return undefined;
  const blocks = Array.from(richContent(rule.rich).children);
  const start = blocks.findIndex(block => block.matches(headings) && block.getAttribute('data-section') === id);
  if (start < 0) return undefined;
  const headingRank = (block: Element) => Number(block.getAttribute('data-outline-level') ?? block.tagName.slice(1));
  const level = headingRank(blocks[start]);
  const end = blocks.findIndex((block, index) => index > start && block.matches(headings) && headingRank(block) <= level);
  return blocks.slice(start, end < 0 ? undefined : end).map(block => block.outerHTML).join('');
}

function renderContent(node: Node, key: number, open?: OpenReference): ReactNode {
  if (node.nodeType === Node.TEXT_NODE) return node.textContent;
  if (!(node instanceof Element)) return null;

  const tag = node.localName;
  if (omit.has(tag)) return null;
  const children = Array.from(node.childNodes, (child, index) => renderContent(child, index, open));
  if (tag === 'a') {
    const reference = parseReference(node.getAttribute('href') ?? '');
    if (reference && open) {
      return <button className="rich-reference-link" key={key} type="button" onClick={event => open(reference, event.currentTarget)}>{children}</button>;
    }
    return <span key={key} className={reference ? 'rich-reference-preview' : undefined}>{children}</span>;
  }
  if (tag === 'br' || tag === 'hr') return createElement(tag, { key });
  return createElement(supported.has(tag) ? tag : 'span', { key }, children);
}

export function RichText({ text, html, onReference, className = '' }: {
  text: string;
  html?: string | null;
  onReference?: OpenReference;
  className?: string;
}) {
  if (!html) return <div className={`preserve-lines ${className}`}>{text}</div>;

  return <div className={`rich-content ${className}`}>
    {Array.from(richContent(html).childNodes, (node, index) => renderContent(node, index, onReference))}
  </div>;
}
