import { Node } from '@tiptap/core';
import type { CommandProps, Commands } from '@tiptap/core';  // Typed CommandProps

// Augment Commands interface to declare our custom command (fixes "does not exist" error)
declare module '@tiptap/core' {
    interface Commands<ReturnType> {
        pageBreak: {
            insertPageBreak: () => ReturnType;
        };
    }
}

export const PageBreak = Node.create({
    name: 'pageBreak',

    group: 'block',
    selectable: false,
    atom: true,

    parseHTML() {
        return [{ tag: 'div[class="page-break"]' }];
    },

    renderHTML({ HTMLAttributes }) {
        return ['div', { ...HTMLAttributes, class: 'page-break' }, 0];
    },

    addCommands() {
        return {
            insertPageBreak: () => ({ commands }: CommandProps) => {  // Typed props
                return commands.insertContent({ type: this.name });
            },
        };
    },
});