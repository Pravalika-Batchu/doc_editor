'use client';
import React, { useCallback, useEffect, useState, useRef } from 'react';
import {
    Bold,
    Italic,
    List,
    ListOrdered,
    Printer,
    FileText,
    Download,
    Eye,
    EyeOff,
    Heading1,
    Heading2,
    AlignLeft,
    AlignCenter,
    AlignRight,
    Underline,
    Strikethrough,
    Code,
    Save,
    Check,
    Sun,
    Moon,
    Trash2,
    RotateCcw,
    RotateCw,
} from 'lucide-react';
import jsPDF from 'jspdf';

const SAMPLE_CONTENT = `# Immigration Petition Cover Letter
## Petitioner Information
**Name:** John Smith
**Address:** 123 Main Street, Anytown, CA 12345
**Date:** January 10, 2026
## Purpose of Petition
This petition is submitted in support of the beneficiary's application for permanent residence in the United States.
### Supporting Evidence
The following documents are included with this petition:
• Birth certificate (certified translation)
• Marriage certificate
• Employment verification letters
• Tax returns for the past three years
• Passport copies
### Legal Basis
1. The beneficiary qualifies under section 203(b)(2) of the Immigration and Nationality Act
2. All required documentation has been submitted
3. Filing fees have been paid in full
**Declaration:** I certify under penalty of perjury that the foregoing is true and correct.
---
*Signature:* _________________
*Date:* _________________`;

const PAGE_HEIGHT_PX = 1056;
const LINE_HEIGHT = 27.6;

type TextAlignment = 'left' | 'center' | 'right';
type Theme = 'light' | 'dark';

const EDITOR_PLACEHOLDER = `Start typing your legal document here...
Use markdown:
# Heading 1
## Heading 2
**bold** _italic_ __underline__ ~~strikethrough~~
Select multiple lines and click bullet/number list buttons to format them all at once!`;

const FORMAT_COMPONENTS = {
    strong: 'strong',
    em: 'em',
    u: 'u',
    s: 's',
    code: 'code',
} as const;

export default function LegalDocumentEditor() {
    const [content, setContent] = useState<string>('');
    const [pages, setPages] = useState<string[]>([]);
    const [showPageBreaks, setShowPageBreaks] = useState<boolean>(true);
    const [fontSize] = useState<number>(12);
    const [theme, setTheme] = useState<Theme>('light');
    const [alignment, setAlignment] = useState<TextAlignment>('left');
    const [saved, setSaved] = useState<boolean>(true);
    const [wordCount, setWordCount] = useState<number>(0);
    const [charCount, setCharCount] = useState<number>(0);

    // History for undo/redo
    const history = useRef<string[]>([]);
    const historyIndex = useRef<number>(-1);

    const editorRef = useRef<HTMLTextAreaElement>(null);
    const previewScrollRef = useRef<HTMLDivElement>(null);
    const timeoutRef = useRef<NodeJS.Timeout | null>(null);

    // Missing declaration - this fixes the error
    const previewScrollPos = useRef<number>(0);

    // Save current state to history
    const saveToHistory = (newContent: string) => {
        if (historyIndex.current < history.current.length - 1) {
            history.current = history.current.slice(0, historyIndex.current + 1);
        }
        history.current.push(newContent);
        historyIndex.current++;
    };

    useEffect(() => {
        if (content && history.current[historyIndex.current] !== content) {
            saveToHistory(content);
        }
    }, [content]);

    // Undo
    const handleUndo = () => {
        if (historyIndex.current > 0) {
            historyIndex.current--;
            setContent(history.current[historyIndex.current]);
            setSaved(false);
        }
    };

    // Redo
    const handleRedo = () => {
        if (historyIndex.current < history.current.length - 1) {
            historyIndex.current++;
            setContent(history.current[historyIndex.current]);
            setSaved(false);
        }
    };

    // Clear editor
    const handleClear = () => {
        if (window.confirm('Are you sure you want to clear the entire document?')) {
            setContent('');
            setSaved(false);
            history.current = [''];
            historyIndex.current = 0;
        }
    };

    useEffect(() => {
        if (previewScrollRef.current) {
            previewScrollPos.current = previewScrollRef.current.scrollTop;
        }
    }, [content]);

    useEffect(() => {
        requestAnimationFrame(() => {
            if (previewScrollRef.current) {
                const el = previewScrollRef.current;
                const maxScroll = el.scrollHeight - el.clientHeight;
                el.scrollTop = Math.min(previewScrollPos.current, maxScroll || 0);
            }
        });
    }, [pages]);

    const formatText = (command: string): void => {
        const textarea = editorRef.current;
        if (!textarea) return;

        const scrollBefore = textarea.scrollTop;
        const start = textarea.selectionStart;
        const end = textarea.selectionEnd;
        const selectedText = content.substring(start, end);

        if (!selectedText) {
            alert('Please select text first!');
            return;
        }

        let wrapper = '';
        switch (command) {
            case 'bold': wrapper = '**'; break;
            case 'italic': wrapper = '_'; break;
            case 'underline': wrapper = '__'; break;
            case 'strike': wrapper = '~~'; break;
            case 'code': wrapper = '`'; break;
        }

        if (wrapper) {
            const lines = selectedText.split('\n');
            let formattedText = '';
            if (lines.length > 1) {
                formattedText = lines
                    .map((line) => (line.trim() ? wrapper + line + wrapper : line))
                    .join('\n');
            } else {
                formattedText = wrapper + selectedText + wrapper;
            }

            const newText = content.substring(0, start) + formattedText + content.substring(end);
            setContent(newText);
            setSaved(false);

            requestAnimationFrame(() => {
                textarea.focus();
                textarea.setSelectionRange(start, start + formattedText.length);
                textarea.scrollTop = scrollBefore;
            });
        }
    };

    const insertHeading = (level: number): void => {
        const textarea = editorRef.current;
        if (!textarea) return;

        const scrollBefore = textarea.scrollTop;
        const start = textarea.selectionStart;

        const lineStart = content.lastIndexOf('\n', start - 1) + 1;
        const lineEnd = content.indexOf('\n', start);
        const actualLineEnd = lineEnd === -1 ? content.length : lineEnd;

        const currentLine = content.substring(lineStart, actualLineEnd);
        const cleanLine = currentLine.replace(/^#+\s*/, '');
        const prefix = '#'.repeat(level) + ' ';

        const newText = content.substring(0, lineStart) + prefix + cleanLine + content.substring(actualLineEnd);

        setContent(newText);
        setSaved(false);

        requestAnimationFrame(() => {
            textarea.focus();
            textarea.scrollTop = scrollBefore;
        });
    };

    const insertList = (type: 'bullet' | 'ordered'): void => {
        const textarea = editorRef.current;
        if (!textarea) return;

        const scrollBefore = textarea.scrollTop;
        const start = textarea.selectionStart;
        const end = textarea.selectionEnd;

        const beforeSelection = content.substring(0, start);
        const afterSelection = content.substring(end);

        const lineStart = beforeSelection.lastIndexOf('\n') + 1;
        const lineEndIndex = content.indexOf('\n', end);
        const lineEnd = lineEndIndex === -1 ? content.length : lineEndIndex;

        const selectedLines = content.substring(lineStart, lineEnd);
        const lines = selectedLines.split('\n');

        const processedLines = lines.map((line, index) => {
            const cleanLine = line.replace(/^[•\-\*]\s*|^\d+\.\s*/, '');
            if (type === 'bullet') {
                return cleanLine ? `• ${cleanLine}` : line;
            } else {
                return cleanLine ? `${index + 1}. ${cleanLine}` : line;
            }
        });

        const newText = content.substring(0, lineStart) + processedLines.join('\n') + content.substring(lineEnd);

        setContent(newText);
        setSaved(false);

        requestAnimationFrame(() => {
            textarea.focus();
            textarea.scrollTop = scrollBefore;
        });
    };

    const applyAlignment = (align: TextAlignment): void => {
        const textarea = editorRef.current;
        if (!textarea) return;

        const scrollBefore = textarea.scrollTop;
        const start = textarea.selectionStart;
        const end = textarea.selectionEnd;

        if (start === end) {
            alert('Please select some text first!');
            return;
        }

        const before = content.substring(0, start);
        const selected = content.substring(start, end);
        const after = content.substring(end);

        const lines = selected.split('\n');
        const alignedLines = lines.map((line) => {
            if (line.trim()) {
                return `{align:${align}}${line}`;
            }
            return line;
        });

        const newSelected = alignedLines.join('\n');
        const newText = before + newSelected + after;

        setContent(newText);
        setSaved(false);

        requestAnimationFrame(() => {
            textarea.focus();
            textarea.setSelectionRange(start, start + newSelected.length);
            textarea.scrollTop = scrollBefore;
        });
    };

    const paginateContent = useCallback((): void => {
        if (!content.trim()) {
            setPages([]);
            return;
        }

        const lines = content.split('\n');
        const newPages: string[] = [];
        let currentPage: string[] = [];
        let currentHeight = 0;

        lines.forEach((line: string) => {
            let lineHeight = LINE_HEIGHT;
            if (line.startsWith('# ')) lineHeight = 48;
            else if (line.startsWith('## ')) lineHeight = 38.4;
            else if (line.startsWith('### ')) lineHeight = 33.6;
            else if (line.startsWith('• ') || line.startsWith('- ') || /^\d+\.\s/.test(line)) lineHeight = 31.2;
            else if (line.trim() === '' || line.trim() === '---') lineHeight = LINE_HEIGHT;

            if (currentHeight + lineHeight > PAGE_HEIGHT_PX && currentPage.length > 0) {
                newPages.push(currentPage.join('\n'));
                currentPage = [line];
                currentHeight = lineHeight;
            } else {
                currentPage.push(line);
                currentHeight += lineHeight;
            }
        });

        if (currentPage.length > 0) {
            newPages.push(currentPage.join('\n'));
        }

        setPages(newPages);
    }, [content]);

    useEffect(() => {
        if (timeoutRef.current) clearTimeout(timeoutRef.current);

        timeoutRef.current = setTimeout(() => {
            paginateContent();

            const words = content.trim().split(/\s+/).filter((w) => w).length;
            const chars = content.length;

            setWordCount(words);
            setCharCount(chars);
        }, 300);

        return () => {
            if (timeoutRef.current) clearTimeout(timeoutRef.current);
        };
    }, [content, paginateContent]);

    const processInlineFormatting = (inputText: string): React.ReactNode => {
        if (!inputText) return '';

        const patterns = [
            { regex: /\*\*(.+?)\*\*/g, tag: 'strong' as const, className: 'font-bold' },
            { regex: /__(.+?)__/g, tag: 'u' as const, className: 'underline' },
            { regex: /~~(.+?)~~/g, tag: 's' as const, className: 'line-through' },
            {
                regex: /`(.+?)`/g,
                tag: 'code' as const,
                className: `${theme === 'dark' ? 'bg-gray-700 text-red-400' : 'bg-gray-200 text-red-600'} px-1 rounded font-mono text-sm`,
            },
            { regex: /_([^_]+?)_/g, tag: 'em' as const, className: 'italic' },
        ];

        const applyFormatting = (str: string): React.ReactNode[] => {
            let parts: React.ReactNode[] = [str];

            patterns.forEach(({ regex, tag, className }) => {
                const newParts: React.ReactNode[] = [];

                parts.forEach((part) => {
                    if (typeof part !== 'string') {
                        newParts.push(part);
                        return;
                    }

                    let lastIndex = 0;
                    let match;
                    regex.lastIndex = 0;

                    while ((match = regex.exec(part)) !== null) {
                        if (match.index > lastIndex) {
                            newParts.push(part.substring(lastIndex, match.index));
                        }
                        const Component = FORMAT_COMPONENTS[tag];
                        newParts.push(
                            <Component key={`fmt-${Math.random().toString(36).slice(2)}`} className={className}>
                                {match[1]}
                            </Component>
                        );
                        lastIndex = match.index + match[0].length;
                    }

                    if (lastIndex < part.length) {
                        newParts.push(part.substring(lastIndex));
                    }
                });

                parts = newParts;
            });

            return parts;
        };

        const result = applyFormatting(inputText);
        return result.length === 1 && typeof result[0] === 'string' ? result[0] : result;
    };

    const renderFormattedText = (text: string, forPrint: boolean = false): React.ReactNode => {
        if (!text) return null;

        const lines = text.split('\n');
        const textColor = forPrint ? 'text-black' : theme === 'dark' ? 'text-gray-200' : 'text-gray-800';

        return lines.map((line, idx) => {
            let displayLine = line;
            let style: React.CSSProperties = { textAlign: alignment };

            if (line.startsWith('{align:')) {
                const match = line.match(/{align:(\w+)}(.*)/);
                if (match) {
                    style.textAlign = match[1] as TextAlignment;
                    displayLine = match[2];
                }
            }

            const trimmedLine = displayLine.trim();

            if (displayLine.startsWith('# ')) {
                return (
                    <h1
                        key={idx}
                        className={`text-3xl font-bold mt-6 mb-3 ${forPrint ? 'text-black' : theme === 'dark' ? 'text-purple-400' : 'text-indigo-900'}`}
                    >
                        {processInlineFormatting(displayLine.substring(2))}
                    </h1>
                );
            }

            if (displayLine.startsWith('## ')) {
                return (
                    <h2
                        key={idx}
                        className={`text-2xl font-bold mt-5 mb-2 ${forPrint ? 'text-black' : theme === 'dark' ? 'text-purple-300' : 'text-indigo-800'}`}
                    >
                        {processInlineFormatting(displayLine.substring(3))}
                    </h2>
                );
            }

            if (displayLine.startsWith('### ')) {
                return (
                    <h3
                        key={idx}
                        className={`text-xl font-semibold mt-4 mb-2 ${forPrint ? 'text-black' : theme === 'dark' ? 'text-purple-200' : 'text-indigo-700'}`}
                    >
                        {processInlineFormatting(displayLine.substring(4))}
                    </h3>
                );
            }

            if (displayLine.startsWith('• ') || displayLine.startsWith('- ') || displayLine.startsWith('* ')) {
                return (
                    <div key={idx} className="flex items-start ml-6 mb-2">
                        <span
                            className={`inline-block w-1.5 h-1.5 rounded-full ${forPrint ? 'bg-black' : theme === 'dark' ? 'bg-purple-400' : 'bg-indigo-600'} mt-2 mr-3 flex-shrink-0`}
                        ></span>
                        <span className={textColor}>{processInlineFormatting(displayLine.substring(2))}</span>
                    </div>
                );
            }

            if (/^\d+\.\s/.test(displayLine)) {
                const match = displayLine.match(/^(\d+)\.\s(.+)/);
                if (match) {
                    return (
                        <div key={idx} className="flex items-start ml-6 mb-2">
                            <span
                                className={`font-semibold ${forPrint ? 'text-black' : theme === 'dark' ? 'text-purple-300' : 'text-indigo-700'} mr-3 flex-shrink-0`}
                            >
                                {match[1]}.
                            </span>
                            <span className={textColor}>{processInlineFormatting(match[2])}</span>
                        </div>
                    );
                }
            }

            if (trimmedLine === '---' || trimmedLine === '***') {
                return <hr key={idx} className={`my-4 border-t-2 ${forPrint ? 'border-black' : theme === 'dark' ? 'border-purple-700' : 'border-indigo-300'}`} />;
            }

            if (trimmedLine === '') {
                return <div key={idx} className="h-3"></div>;
            }

            return (
                <p key={idx} className={`mb-2 ${textColor}`} style={style}>
                    {processInlineFormatting(displayLine)}
                </p>
            );
        });
    };

    const handlePrint = (): void => {
        window.print();
    };

    const handleExport = (): void => {
        const doc = new jsPDF({
            orientation: 'p',
            unit: 'pt',
            format: 'letter'
        });
        doc.setFont('times');
        doc.setFontSize(12);

        pages.forEach((page, idx) => {
            if (idx > 0) doc.addPage();
            const lines = page.split('\n');
            let y = 72; // 1 inch top margin
            lines.forEach(line => {
                const wrapped = doc.splitTextToSize(line, 468); // ~6.5in content width
                doc.text(wrapped, 72, y);
                y += wrapped.length * 14.4; // 12pt + 1.2 line spacing
                if (y > 720) { // bottom margin check
                    doc.addPage();
                    y = 72;
                }
            });
        });

        doc.save(`legal-document-${Date.now()}.pdf`);
    };

    const handleSave = (): void => {
        setSaved(true);
        setTimeout(() => setSaved(false), 2000);
    };

    return (
        <div
            className={`min-h-screen transition-colors duration-200 ${theme === 'dark' ? 'bg-gray-900' : 'bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-100'
                }`}
        >
            <style>{`
        @media print {
          * {
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          body * { visibility: hidden; }
          .print-area, .print-area * { visibility: visible; }
          .print-area {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
          }
          .print-page {
            page-break-after: always;
            page-break-inside: avoid;
            padding: 72px;
            width: 8.5in;
            height: 11in;
            background: white;
            margin: 0;
            box-sizing: border-box;
            position: relative;
          }
          .print-page:last-child {
            page-break-after: avoid;
          }
          @page {
            size: letter;
            margin: 0;
          }
          .print-content {
            font-size: 12pt;
            line-height: 1.6;
            color: black;
          }
          .print-content h1 {
            font-size: 24pt;
            margin-top: 24pt;
            margin-bottom: 12pt;
            line-height: 1.2;
          }
          .print-content h2 {
            font-size: 18pt;
            margin-top: 18pt;
            margin-bottom: 9pt;
            line-height: 1.2;
          }
          .print-content h3 {
            font-size: 14pt;
            margin-top: 14pt;
            margin-bottom: 7pt;
            line-height: 1.2;
          }
          .print-content p {
            margin-bottom: 8pt;
          }
          .print-content hr {
            margin: 24pt 0;
          }
        }
      `}</style>

            <div className="container mx-auto p-4 max-w-7xl">
                <header className="text-center mb-6 print:hidden">
                    <div className="flex items-center justify-between">
                        <div className="flex-1">
                            <h1 className="text-4xl font-bold bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 bg-clip-text text-transparent mb-2">
                                Legal Document Editor Pro
                            </h1>
                            <p className={`text-lg ${theme === 'dark' ? 'text-gray-400' : 'text-gray-600'}`}>
                                USCIS-Ready Formatting with Real-Time Pagination
                            </p>
                        </div>
                        <div className="flex gap-2">
                            <button
                                onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
                                className={`p-3 ${theme === 'dark' ? 'bg-gray-700 hover:bg-gray-600 text-gray-200' : 'bg-slate-100 hover:bg-slate-200 text-gray-700'} rounded-xl transition-all`}
                                title="Toggle theme"
                            >
                                {theme === 'light' ? <Moon className="h-5 w-5" /> : <Sun className="h-5 w-5 text-yellow-400" />}
                            </button>
                        </div>
                    </div>
                </header>

                <div
                    className={`${theme === 'dark' ? 'bg-gray-800' : 'bg-white'
                        } p-3 rounded-xl shadow-lg mb-4 flex justify-between items-center print:hidden transition-colors duration-200`}
                >
                    <div className="flex gap-6 text-sm">
                        <span className={theme === 'dark' ? 'text-gray-300' : 'text-gray-600'}>
                            <strong className={theme === 'dark' ? 'text-purple-400' : 'text-indigo-600'}>{pages.length}</strong>{' '}
                            {pages.length === 1 ? 'Page' : 'Pages'}
                        </span>
                        <span className={theme === 'dark' ? 'text-gray-300' : 'text-gray-600'}>
                            <strong className={theme === 'dark' ? 'text-purple-400' : 'text-purple-600'}>{wordCount}</strong> Words
                        </span>
                        <span className={theme === 'dark' ? 'text-gray-300' : 'text-gray-600'}>
                            <strong className={theme === 'dark' ? 'text-purple-400' : 'text-pink-600'}>{charCount}</strong> Characters
                        </span>
                    </div>
                    {saved && (
                        <div className="flex items-center gap-2 text-green-600 text-sm">
                            <Check className="h-4 w-4" />
                            <span>Saved</span>
                        </div>
                    )}
                </div>

                <div
                    className={`sticky top-0 z-40 ${theme === 'dark' ? 'bg-gray-800' : 'bg-white'
                        } p-4 rounded-xl shadow-lg mb-6 print:hidden transition-colors duration-200`}
                >
                    <div className="flex gap-2 justify-center flex-wrap">
                        <button onClick={() => formatText('bold')} title="Bold" className="p-2.5 bg-blue-100 hover:bg-blue-200 text-blue-700 rounded-lg transition-all">
                            <Bold className="h-4 w-4" />
                        </button>
                        <button onClick={() => formatText('italic')} title="Italic" className="p-2.5 bg-purple-100 hover:bg-purple-200 text-purple-700 rounded-lg transition-all">
                            <Italic className="h-4 w-4" />
                        </button>
                        <button onClick={() => formatText('underline')} title="Underline" className="p-2.5 bg-pink-100 hover:bg-pink-200 text-pink-700 rounded-lg transition-all">
                            <Underline className="h-4 w-4" />
                        </button>
                        <button onClick={() => formatText('strike')} title="Strikethrough" className="p-2.5 bg-red-100 hover:bg-red-200 text-red-700 rounded-lg transition-all">
                            <Strikethrough className="h-4 w-4" />
                        </button>
                        <button onClick={() => formatText('code')} title="Code" className="p-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg transition-all">
                            <Code className="h-4 w-4" />
                        </button>

                        <div className="w-px bg-gray-300 mx-1"></div>

                        <button onClick={() => insertHeading(1)} title="Heading 1" className="p-2.5 bg-indigo-100 hover:bg-indigo-200 text-indigo-700 rounded-lg transition-all">
                            <Heading1 className="h-4 w-4" />
                        </button>
                        <button onClick={() => insertHeading(2)} title="Heading 2" className="p-2.5 bg-indigo-100 hover:bg-indigo-200 text-indigo-700 rounded-lg transition-all">
                            <Heading2 className="h-4 w-4" />
                        </button>

                        <div className="w-px bg-gray-300 mx-1"></div>

                        <button onClick={() => insertList('bullet')} title="Bullet List" className="p-2.5 bg-green-100 hover:bg-green-200 text-green-700 rounded-lg transition-all">
                            <List className="h-4 w-4" />
                        </button>
                        <button onClick={() => insertList('ordered')} title="Numbered List" className="p-2.5 bg-green-100 hover:bg-green-200 text-green-700 rounded-lg transition-all">
                            <ListOrdered className="h-4 w-4" />
                        </button>

                        <div className="w-px bg-gray-300 mx-1"></div>

                        <button
                            onClick={() => applyAlignment('left')}
                            title="Align Left (selected lines)"
                            className={`p-2.5 ${alignment === 'left' ? 'bg-cyan-200' : 'bg-cyan-100 hover:bg-cyan-200'} text-cyan-700 rounded-lg transition-all`}
                        >
                            <AlignLeft className="h-4 w-4" />
                        </button>
                        <button
                            onClick={() => applyAlignment('center')}
                            title="Align Center (selected lines)"
                            className={`p-2.5 ${alignment === 'center' ? 'bg-cyan-200' : 'bg-cyan-100 hover:bg-cyan-200'} text-cyan-700 rounded-lg transition-all`}
                        >
                            <AlignCenter className="h-4 w-4" />
                        </button>
                        <button
                            onClick={() => applyAlignment('right')}
                            title="Align Right (selected lines)"
                            className={`p-2.5 ${alignment === 'right' ? 'bg-cyan-200' : 'bg-cyan-100 hover:bg-cyan-200'} text-cyan-700 rounded-lg transition-all`}
                        >
                            <AlignRight className="h-4 w-4" />
                        </button>

                        <div className="w-px bg-gray-300 mx-1"></div>

                        <button
                            onClick={() => setShowPageBreaks(!showPageBreaks)}
                            title="Toggle Page Breaks"
                            className="p-2.5 bg-yellow-100 hover:bg-yellow-200 text-yellow-700 rounded-lg transition-all"
                        >
                            {showPageBreaks ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                        </button>

                        <button onClick={handleClear} title="Clear Editor" className="p-2.5 bg-red-100 hover:bg-red-200 text-red-700 rounded-lg transition-all">
                            <Trash2 className="h-4 w-4" />
                        </button>

                        <button
                            onClick={handleUndo}
                            title="Undo"
                            disabled={historyIndex.current <= 0}
                            className={`p-2.5 ${historyIndex.current <= 0 ? 'opacity-50 cursor-not-allowed' : ''} bg-amber-100 hover:bg-amber-200 text-amber-700 rounded-lg transition-all`}
                        >
                            <RotateCcw className="h-4 w-4" />
                        </button>

                        <button
                            onClick={handleRedo}
                            title="Redo"
                            disabled={historyIndex.current >= history.current.length - 1}
                            className={`p-2.5 ${historyIndex.current >= history.current.length - 1 ? 'opacity-50 cursor-not-allowed' : ''} bg-amber-100 hover:bg-amber-200 text-amber-700 rounded-lg transition-all`}
                        >
                            <RotateCw className="h-4 w-4" />
                        </button>

                        <div className="w-px bg-gray-300 mx-1"></div>

                        <button onClick={handleSave} title="Save" className="p-2.5 bg-emerald-100 hover:bg-emerald-200 text-emerald-700 rounded-lg transition-all">
                            <Save className="h-4 w-4" />
                        </button>

                        <button onClick={handlePrint} title="Print" className="p-2.5 bg-indigo-100 hover:bg-indigo-200 text-indigo-700 rounded-lg transition-all">
                            <Printer className="h-4 w-4" />
                        </button>

                        <button onClick={handleExport} title="Export PDF" className="p-2.5 bg-violet-100 hover:bg-violet-200 text-violet-700 rounded-lg transition-all">
                            <Download className="h-4 w-4" />
                        </button>

                        <button onClick={() => setContent(SAMPLE_CONTENT)} title="Load Sample" className="p-2.5 bg-orange-100 hover:bg-orange-200 text-orange-700 rounded-lg transition-all">
                            <FileText className="h-4 w-4" />
                        </button>
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <div
                        className={`${theme === 'dark' ? 'bg-gray-800' : 'bg-white'} p-6 rounded-xl shadow-lg h-[700px] flex flex-col print:hidden transition-colors duration-200`}
                    >
                        <h2 className={`text-lg font-semibold mb-3 ${theme === 'dark' ? 'text-purple-400' : 'text-indigo-700'}`}>
                            Editor
                        </h2>
                        <textarea
                            ref={editorRef}
                            value={content}
                            onChange={(e) => {
                                setContent(e.target.value);
                                setSaved(false);
                            }}
                            className={`flex-1 w-full p-4 ${theme === 'dark' ? 'bg-gray-900 text-gray-200 border-gray-700' : 'bg-gray-50 text-gray-900 border-gray-200'
                                } border rounded-lg focus:outline-none focus:ring-2 ${theme === 'dark' ? 'focus:ring-purple-500' : 'focus:ring-indigo-500'
                                } font-serif resize-none transition-colors duration-200`}
                            placeholder={EDITOR_PLACEHOLDER}
                            style={{ fontSize: `${fontSize}pt`, lineHeight: '1.6' }}
                        />
                    </div>

                    <div
                        className={`${theme === 'dark' ? 'bg-gray-800' : 'bg-white'} rounded-xl shadow-lg h-[700px] flex flex-col print:hidden transition-colors duration-200`}
                    >
                        <div
                            className={`${theme === 'dark' ? 'bg-gray-800' : 'bg-white'} p-4 rounded-t-xl border-b ${theme === 'dark' ? 'border-gray-700' : 'border-gray-200'}`}
                        >
                            <h2 className={`text-lg font-semibold ${theme === 'dark' ? 'text-purple-400' : 'text-indigo-700'}`}>
                                Preview ({pages.length} {pages.length === 1 ? 'Page' : 'Pages'})
                            </h2>
                        </div>
                        <div
                            ref={previewScrollRef}
                            className={`flex-1 overflow-auto p-6 ${theme === 'dark' ? 'bg-gray-900' : 'bg-gray-50'}`}
                        >
                            {pages.length === 0 ? (
                                <div className="text-center py-20 text-gray-400">
                                    <FileText className="h-16 w-16 mx-auto mb-4 opacity-50" />
                                    <p>Start typing to see preview</p>
                                </div>
                            ) : (
                                pages.map((pageContent: string, idx: number) => (
                                    <div key={idx}>
                                        {showPageBreaks && idx > 0 && (
                                            <div className="relative my-12">
                                                <hr className={`border-t-2 border-dashed ${theme === 'dark' ? 'border-purple-500' : 'border-indigo-300'}`} />
                                                <span
                                                    className={`absolute left-1/2 -translate-x-1/2 -top-3 px-4 ${theme === 'dark' ? 'bg-gradient-to-r from-purple-600 to-pink-600' : 'bg-gradient-to-r from-indigo-600 to-purple-600'
                                                        } text-white text-xs font-semibold py-1 rounded-full shadow-lg`}
                                                >
                                                    Page Break
                                                </span>
                                            </div>
                                        )}
                                        <div
                                            className={`${theme === 'dark' ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200'} p-12 rounded-lg shadow-sm border transition-colors duration-200 mb-8`}
                                            style={{ minHeight: '11in', width: '8.5in', maxWidth: '100%', margin: '0 auto' }}
                                        >
                                            <div className={`text-center mb-6 text-sm font-semibold ${theme === 'dark' ? 'text-purple-400' : 'text-indigo-700'}`}>
                                                Page {idx + 1} of {pages.length}
                                            </div>
                                            <div className="font-serif" style={{ fontSize: `${fontSize}pt`, lineHeight: '1.6' }}>
                                                {renderFormattedText(pageContent, false)}
                                            </div>
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                </div>

                <div className="print-area hidden print:block">
                    {pages.map((pageContent: string, idx: number) => (
                        <div key={idx} className="print-page">
                            <div className="text-center mb-6 text-sm font-semibold text-gray-700">
                                Page {idx + 1} of {pages.length}
                            </div>
                            <div className="print-content font-serif">{renderFormattedText(pageContent, true)}</div>
                        </div>
                    ))}
                </div>

                <footer className="mt-8 text-center print:hidden">
                    <div
                        className={`${theme === 'dark' ? 'bg-gray-800 text-gray-300 border-gray-700' : 'bg-gray-50 text-gray-600 border-gray-200'} p-6 rounded-xl shadow-sm border transition-colors duration-200`}
                    >
                        <p className="text-sm">
                            💡 <strong>Pro Tips:</strong> Use markdown syntax for formatting. Alignment applies only to selected text. Ctrl+Z / Ctrl+Y for undo/redo. Print matches USCIS letter format (8.5" × 11").
                        </p>
                    </div>
                </footer>
            </div>
        </div>
    );
}