import { Node } from '@tiptap/core';
import type { CommandProps, Commands } from '@tiptap/core';

declare module '@tiptap/core' {
    interface Commands<ReturnType> {
        pageNumber: {
            insertPageNumber: () => ReturnType;
        };
    }
}

export const PageNumber = Node.create({
    name: 'pageNumber',

    group: 'block',
    selectable: false,
    atom: true,

    addAttributes() {
        return {
            page: {
                default: 1,
            },
        };
    },

    parseHTML() {
        return [{ tag: 'div[class="page-number"]' }];
    },

    renderHTML({ HTMLAttributes }) {
        return ['div', { ...HTMLAttributes, class: 'page-number' }, `Page ${HTMLAttributes.page || 'X'}`];
    },

    addCommands() {
        return {
            insertPageNumber: () => ({ commands }: CommandProps) => {
                return commands.insertContent({ type: this.name });
            },
        };
    },
});