export function printHtml(html: string) {
  const errorScript = `
    <script>
      function handleLogoError(img) {
        if (!img) return;
        img.onerror = null;
        var stage = img.getAttribute('data-stage') || 'primary';
        var currentSrc = img.src;

        if (stage === 'primary') {
          // 1. Try local dev fallback
          if (window.location.hostname === 'localhost' && !currentSrc.includes('localhost:5000')) {
            img.setAttribute('data-stage', 'dev-local');
            try {
              var url = new URL(currentSrc);
              img.src = 'http://localhost:5000' + url.pathname + url.search;
              return;
            } catch (e) {}
          }

          // New VPS URL: https://pms-backend-1j4y.onrender.com
          // Updated: API URL changed to Production Domain
          if (!currentSrc.includes('pms-backend-1j4y.onrender.com')) {
            img.setAttribute('data-stage', 'prod-fallback');
            try {
              var url = new URL(currentSrc);
              img.src = 'https://pms-backend-1j4y.onrender.com' + url.pathname + url.search;
              return;
            } catch (e) {}
          }
        }

        // VPS URL: https://pms-backend-1j4y.onrender.com
        // Updated: API URL changed to Production Domain
        if (stage === 'dev-local' && !currentSrc.includes('pms-backend-1j4y.onrender.com')) {
            img.setAttribute('data-stage', 'prod-fallback');
            try {
                var url = new URL(currentSrc);
                img.src = 'https://pms-backend-1j4y.onrender.com' + url.pathname + url.search;
                return;
            } catch (e) {}
        }

        img.style.display = 'none';
        var parent = img.parentElement;
        if (parent && (parent.classList.contains('invoice-watermark') || parent.classList.contains('center'))) {
          if (parent.children.length === 1) parent.style.display = 'none';
        }
      }
    </script>
  `;

  // Inject script into head if exists, otherwise body
  let finalHtml = html;
  if (html.includes('</head>')) {
    finalHtml = html.replace('</head>', `${errorScript}</head>`);
  } else if (html.includes('<body>')) {
    finalHtml = html.replace('<body>', `<body>${errorScript}`);
  } else {
    finalHtml = errorScript + html;
  }

  // Create a hidden iframe for printing (Tauri-safe)
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document || iframe.contentDocument;
  if (!doc) {
    console.error('Failed to access iframe document for printing');
    return;
  }

  doc.open();
  doc.write(finalHtml);
  doc.close();

  // Wait for content (especially images like logo) to load then print
  const triggerPrint = () => {
    if (iframe.contentWindow) {
      iframe.contentWindow.focus();
      iframe.contentWindow.print();

      // Cleanup: remove iframe after small delay so print dialog stays open
      setTimeout(() => {
        document.body.removeChild(iframe);
      }, 500);
    }
  };

  // Modern browsers and Tauri usually handle window.print() well on iframes
  if (iframe.contentWindow) {
    iframe.contentWindow.onload = triggerPrint;
    // Fallback if onload doesn't fire or for specific content cases
    setTimeout(triggerPrint, 800);
  }
}

export function downloadHtml(html: string, fileName: string) {
  const blob = new Blob([html], { type: 'text/html' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
