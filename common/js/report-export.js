// Форматування та екранування полів CSV.
function csvCell(value) {
    let text = value == null ? '' : typeof value === 'number'
        ? String(value).replace('.', ',') : String(value);
    // Захист текстових полів від виконання формул у табличних редакторах.
    if (typeof value === 'string' && /^(?:\s*[=+@-]|[\t\r\n])/.test(text)
        && !/^[+-]?\d+(?:[.,]\d+)?$/.test(text)) {
        text = "'" + text;
    }
    return '"' + text.replaceAll('"', '""') + '"';
}

// Експорт CSV у кодуванні UTF-8 з роздільником «;».
export function downloadCsv(rows, filename) {
    const content = '\uFEFF' + rows.map(row => row.map(csvCell).join(';')).join('\r\n');
    const url = URL.createObjectURL(new Blob([content], {type: 'text/csv;charset=utf-8'}));
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Друк протоколу з відновленням стану сторінки.
export function printProtocol(lab, variant) {
    const mode = `lr${lab}-printing`;
    const title = document.title;
    document.body.classList.add(mode);
    document.title = `LR${lab}_variant${variant}_protocol`;
    try {
        window.print();
    } finally {
        document.body.classList.remove(mode);
        document.title = title;
    }
}
