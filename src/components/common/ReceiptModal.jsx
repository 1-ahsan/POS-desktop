import React from 'react';
import Modal from './Modal';
import Button from './Button';
import { Printer, X } from 'lucide-react';

export default function ReceiptModal({ isOpen, onClose, content, receiptContent, htmlContent, title = "Receipt Preview" }) {
  // Support both old 'receiptContent' prop and new 'content'/'htmlContent' props
  const textContent = content || receiptContent || '';
  const html = htmlContent || '';

  const handlePrint = () => {
    const printWindow = window.open('', '_blank');
    
    if (html) {
      // Use HTML content with logo
      printWindow.document.write(`
        <html>
          <head>
            <title>${title}</title>
            <style>
              body {
                margin: 0;
                padding: 20px;
                background: #fff;
              }
              @media print {
                body { padding: 0; }
              }
            </style>
          </head>
          <body>
            ${html}
          </body>
        </html>
      `);
    } else {
      // Fallback to text content
      printWindow.document.write(`
        <html>
          <head>
            <title>${title}</title>
            <style>
              body {
                font-family: 'Courier New', monospace;
                font-size: 12px;
                line-height: 1.4;
                padding: 20px;
                margin: 0;
              }
              pre {
                white-space: pre-wrap;
                word-wrap: break-word;
                margin: 0;
              }
              @media print {
                body { padding: 0; }
              }
            </style>
          </head>
          <body>
            <pre>${textContent}</pre>
          </body>
        </html>
      `);
    }
    
    printWindow.document.close();
    printWindow.print();
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(textContent).then(() => {
      alert('Receipt copied to clipboard!');
    });
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title} size="md">
      <div className="space-y-4">
        {/* Receipt Content - Show HTML if available, otherwise text */}
        <div className="bg-white dark:bg-[#18181b] rounded-lg p-4 overflow-auto max-h-[500px] border border-gray-200 dark:border-gray-700">
          {html ? (
            <div 
              className="receipt-html-content"
              dangerouslySetInnerHTML={{ __html: html }}
            />
          ) : (
            <pre className="font-mono text-xs leading-relaxed whitespace-pre-wrap text-gray-800 dark:text-gray-200">
              {textContent}
            </pre>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex justify-end gap-3 pt-4 border-t border-gray-200 dark:border-gray-700">
          <Button variant="secondary" onClick={onClose}>
            <X className="w-4 h-4 mr-2" />
            Close
          </Button>
          <Button variant="secondary" onClick={handleCopy}>
            Copy
          </Button>
          <Button onClick={handlePrint}>
            <Printer className="w-4 h-4 mr-2" />
            Print
          </Button>
        </div>

        {/* Info Text */}
        <div className="text-sm text-gray-500 dark:text-gray-400 text-center">
          <p>This receipt can be printed to a thermal printer or saved as PDF</p>
        </div>
      </div>
    </Modal>
  );
}
