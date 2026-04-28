import JsBarcode from 'jsbarcode';

export function generateBarcodeDataURL(value, options = {}) {
  const canvas = document.createElement('canvas');
  
  JsBarcode(canvas, value, {
    format: 'CODE128',
    width: options.width || 2,
    height: options.height || 50,
    displayValue: options.displayValue !== false,
    fontSize: options.fontSize || 14,
    margin: options.margin || 10,
    background: '#ffffff',
    lineColor: '#000000'
  });
  
  return canvas.toDataURL('image/png');
}

export function generateBarcodeSVG(value, options = {}) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  
  JsBarcode(svg, value, {
    format: 'CODE128',
    width: options.width || 2,
    height: options.height || 50,
    displayValue: options.displayValue !== false,
    fontSize: options.fontSize || 14,
    margin: options.margin || 10,
    background: '#ffffff',
    lineColor: '#000000'
  });
  
  return new XMLSerializer().serializeToString(svg);
}

export function printBarcodeLabels(products, labelSize = 'medium') {
  const sizes = {
    small: { width: 1.5, height: 30, fontSize: 10, cols: 4 },
    medium: { width: 2, height: 50, fontSize: 12, cols: 3 },
    large: { width: 2.5, height: 70, fontSize: 14, cols: 2 }
  };
  
  const size = sizes[labelSize] || sizes.medium;
  
  let labelsHtml = products.map(product => {
    const barcodeDataUrl = generateBarcodeDataURL(product.sku, {
      width: size.width,
      height: size.height,
      fontSize: size.fontSize
    });
    
    return `
      <div class="barcode-label">
        <div class="product-name">${product.name}</div>
        <img src="${barcodeDataUrl}" alt="${product.sku}" />
        <div class="product-price">${product.formattedPrice || ''}</div>
      </div>
    `;
  }).join('');

  const printWindow = window.open('', '_blank');
  printWindow.document.write(`
    <!DOCTYPE html>
    <html>
    <head>
      <title>Barcode Labels</title>
      <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { font-family: Arial, sans-serif; }
        .labels-container {
          display: grid;
          grid-template-columns: repeat(${size.cols}, 1fr);
          gap: 10px;
          padding: 10px;
        }
        .barcode-label {
          border: 1px dashed #ccc;
          padding: 8px;
          text-align: center;
          page-break-inside: avoid;
        }
        .product-name {
          font-size: ${size.fontSize - 2}px;
          font-weight: bold;
          margin-bottom: 5px;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .product-price {
          font-size: ${size.fontSize}px;
          font-weight: bold;
          margin-top: 5px;
        }
        img { max-width: 100%; height: auto; }
        @media print {
          .barcode-label { border: 1px dashed #ccc; }
        }
      </style>
    </head>
    <body>
      <div class="labels-container">${labelsHtml}</div>
      <script>window.onload = () => { window.print(); }</script>
    </body>
    </html>
  `);
  printWindow.document.close();
}
