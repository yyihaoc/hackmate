'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import { Copy, Download, Play, Check } from 'lucide-react';

interface CodeDisplayProps {
  code: string;
  title?: string;
  language?: string;
}

export const CodeDisplay = ({ code, title = "Generated Code", language = "html" }: CodeDisplayProps) => {
  const [copied, setCopied] = useState(false);
  const [isRunning, setIsRunning] = useState(false);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    const fileName = language === 'html' ? 'index.html' : `code.${language}`;
    const blob = new Blob([code], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleRun = () => {
    setIsRunning(true);
    
    // Create a new window to run the code
    const newWindow = window.open('', '_blank');
    if (newWindow) {
      if (language === 'html' || code.includes('<html') || code.includes('<!DOCTYPE')) {
        // If it's HTML, write directly
        newWindow.document.write(code);
        newWindow.document.close();
      } else {
        // For other code, wrap in basic HTML
        const wrappedCode = `
<!DOCTYPE html>
<html>
<head>
    <title>Generated Code - HackMate</title>
    <style>
        body { font-family: Arial, sans-serif; margin: 20px; }
        pre { background: #f5f5f5; padding: 15px; border-radius: 5px; overflow: auto; }
        .console { background: #1e1e1e; color: #fff; padding: 15px; border-radius: 5px; margin-top: 10px; }
    </style>
</head>
<body>
    <h1>Generated Code Output</h1>
    <pre><code>${code.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</code></pre>
    
    <div class="console" id="console">
        <div>Console Output:</div>
    </div>
    
    <script>
        // Override console.log to display in the page
        const originalLog = console.log;
        console.log = function(...args) {
            originalLog.apply(console, arguments);
            const consoleDiv = document.getElementById('console');
            const logDiv = document.createElement('div');
            logDiv.textContent = args.join(' ');
            consoleDiv.appendChild(logDiv);
        };
        
        try {
            ${code.includes('<script>') ? '' : code}
        } catch (error) {
            console.log('Error: ' + error.message);
        }
    </script>
</body>
</html>`;
        newWindow.document.write(wrappedCode);
        newWindow.document.close();
      }
    }
    
    setTimeout(() => setIsRunning(false), 1000);
  };

  return (
    <motion.div
      className="bg-gray-900 rounded-lg overflow-hidden"
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.3 }}
    >
      {/* Header */}
      <div className="bg-gray-800 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex gap-2">
            <div className="w-3 h-3 bg-red-500 rounded-full"></div>
            <div className="w-3 h-3 bg-yellow-500 rounded-full"></div>
            <div className="w-3 h-3 bg-green-500 rounded-full"></div>
          </div>
          <span className="text-gray-300 text-sm font-medium">{title}</span>
          <span className="px-2 py-1 bg-blue-600 text-blue-100 text-xs rounded">
            {language.toUpperCase()}
          </span>
        </div>
        
        <div className="flex items-center gap-2">
          <motion.button
            onClick={handleCopy}
            className="p-2 text-gray-400 hover:text-white hover:bg-gray-700 rounded transition-colors"
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
          >
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
          </motion.button>
          
          <motion.button
            onClick={handleDownload}
            className="p-2 text-gray-400 hover:text-white hover:bg-gray-700 rounded transition-colors"
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
          >
            <Download className="w-4 h-4" />
          </motion.button>
          
          <motion.button
            onClick={handleRun}
            disabled={isRunning}
            className="flex items-center gap-2 px-3 py-2 bg-green-600 text-white rounded hover:bg-green-700 disabled:opacity-50 transition-colors"
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
          >
            <Play className="w-4 h-4" />
            {isRunning ? 'Running...' : 'Run Code'}
          </motion.button>
        </div>
      </div>
      
      {/* Code Content */}
      <div className="p-4 max-h-96 overflow-auto">
        <pre className="text-gray-300 text-sm leading-relaxed">
          <code>{code}</code>
        </pre>
      </div>
    </motion.div>
  );
};