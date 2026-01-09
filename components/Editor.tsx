'use client';

import { useEditor, EditorContent } from '@tiptap/react';
import type { Editor as TiptapEditor } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import { PageBreak } from '../extensions/PageBreak';
import { PageNumber } from '../extensions/PageNumber';
import { DOMSerializer, Fragment } from 'prosemirror-model';
import { useCallback, useEffect } from 'react';

const PAGE_HEIGHT = 872;  // Adjusted for page num (~20px + margin)

// For testing: Swap to short placeholder for submission
const LONG_TEST_CONTENT = Array.from({ length: 50 }, (_, i) => `Paragraph ${i + 1}: Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.`).join('\n\n');

const removePageBreaks = (content: any): any[] => {
    if (!content) return [];
    if (Array.isArray(content)) {
        // Fixed: Deep flatMap + strict filter (no undefined, valid objects only)
        const flattened = content.flatMap(item => {
            const result = removePageBreaks(item);
            return Array.isArray(result) ? result : [result];
        });
        return flattened.filter((node): node is any =>
            node && typeof node === 'object' && node.type && node.type !== 'pageBreak' && node.type !== 'pageNumber'
        );
    }
    if (content && typeof content === 'object') {
        if (content.type === 'pageBreak' || content.type === 'pageNumber') return [];
        if (content.content) content.content = removePageBreaks(content.content);  // Mutate nested
        return [content];
    }
    return [];  // Non-object: Drop
};

const paginateContent = async (editor: TiptapEditor | null) => {
    if (!editor || !editor.view) return;
    const originalJson = editor.getJSON();  // Fixed: Save original for rollback
    const json = originalJson;
    if (!json.content) return;

    let cleanContent = removePageBreaks(json.content);
    cleanContent = cleanContent.filter(node => node !== undefined && node !== null && node.type);  // Extra: Valid type
    if (cleanContent.length === 0) return;

    const cleanJson = { type: 'doc', content: cleanContent };

    const tempDiv = document.createElement('div');
    tempDiv.className = 'measure-div';
    document.body.appendChild(tempDiv);

    try {
        const serializer = DOMSerializer.fromSchema(editor.schema);

        // Fixed: Try-catch nodeFromJSON to prevent crash/erasure
        let docNode;
        try {
            docNode = editor.schema.nodeFromJSON(cleanJson);
        } catch (parseError) {
            console.error('JSON parse error (skipping pagination):', parseError);
            return;  // Skip if invalid—preserve content
        }

        const fragment: Fragment = docNode.content;
        if (fragment.size === 0) return;

        const domFragment = serializer.serializeFragment(fragment);
        if (!domFragment || (domFragment as DocumentFragment).childElementCount === 0) return;

        tempDiv.appendChild(domFragment);
        tempDiv.offsetHeight;  // Reflow

        const blocks = Array.from(tempDiv.children) as HTMLElement[];
        if (blocks.length === 0) return;

        const insertPositions: number[] = [];
        let currentHeight = 0;

        for (let i = 0; i < blocks.length; i++) {
            const block = blocks[i];
            if (!block) continue;
            const height = block.offsetHeight || 0;
            if (currentHeight + height > PAGE_HEIGHT && currentHeight > 0) {
                insertPositions.push(i);
                currentHeight = height;
            } else {
                currentHeight += height;
            }
        }

        if (insertPositions.length === 0) return;

        const newContent: any[] = [];
        let pageCount = 1;
        cleanContent.forEach((node: any, i: number) => {
            if (insertPositions.includes(i)) {
                newContent.push({ type: 'pageBreak' });
                newContent.push({ type: 'pageNumber', attrs: { page: pageCount } });
                pageCount++;
            }
            newContent.push(node);
        });

        const newDocJson = { type: 'doc', content: newContent };

        // Fixed: Try-catch setContent with rollback to prevent erasure
        try {
            editor.commands.setContent(newDocJson, { emitUpdate: false });
        } catch (setError) {
            console.error('Set content error (rolling back):', setError);
            editor.commands.setContent(originalJson, { emitUpdate: false });  // Rollback to original
        }
    } catch (error) {
        console.error('Pagination error:', error);
    } finally {
        if (document.body.contains(tempDiv)) document.body.removeChild(tempDiv);
    }
};

let debounceTimeout: NodeJS.Timeout;

export default function Editor() {
    const editor = useEditor({
        extensions: [StarterKit, PageBreak, PageNumber],
        content: '<p data-placeholder="Start drafting your legal document...">Start typing here...</p>',
        immediatelyRender: false,
        onUpdate: useCallback(({ editor: ed }: { editor: TiptapEditor | null }) => {
            clearTimeout(debounceTimeout);
            debounceTimeout = setTimeout(() => paginateContent(ed), 300);
        }, []),
    });

    useEffect(() => {
        if (editor) {
            const timer = setTimeout(() => paginateContent(editor), 500);
            return () => clearTimeout(timer);
        }
    }, [editor]);

    return (
        <div className="container mx-auto p-4">
            <h1 className="text-2xl font-bold mb-4">Legal Document Editor with Pagination</h1>
            <div className="bg-gray-100 p-4 rounded">
                <EditorContent editor={editor} className="ProseMirror" />
            </div>
            <p className="mt-4 text-sm text-gray-600">
                Tip: Type or paste long content to see dynamic page breaks with numbers. Use # for headings, **bold**, - for bullets. Print (Ctrl+P) matches USCIS format.
            </p>
        </div>
    );
}