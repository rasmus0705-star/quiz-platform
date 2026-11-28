'use strict';

(() => {
  function detectDelimiter(text) {
    const line = text.split(/\r?\n/, 1)[0] || '';
    let quoted = false, semicolons = 0, commas = 0;
    for (let i = 0; i < line.length; i++) {
      if (line[i] === '"') {
        if (quoted && line[i + 1] === '"') i++;
        else quoted = !quoted;
      } else if (!quoted && line[i] === ';') semicolons++;
      else if (!quoted && line[i] === ',') commas++;
    }
    return semicolons >= commas ? ';' : ',';
  }

  function parse(text) {
    const source = String(text).replace(/^\uFEFF/, '');
    const delimiter = detectDelimiter(source);
    const rows = [];
    let fields = [], field = '', quoted = false, line = 1, rowLine = 1;
    for (let i = 0; i < source.length; i++) {
      const char = source[i];
      if (quoted) {
        if (char === '"' && source[i + 1] === '"') { field += '"'; i++; }
        else if (char === '"') quoted = false;
        else { field += char; if (char === '\n') line++; }
      } else if (char === '"' && field === '') quoted = true;
      else if (char === delimiter) { fields.push(field); field = ''; }
      else if (char === '\n' || char === '\r') {
        fields.push(field); field = '';
        if (fields.some(value => value.trim() !== '')) rows.push({ line: rowLine, fields });
        fields = [];
        if (char === '\r' && source[i + 1] === '\n') i++;
        line++; rowLine = line;
      } else field += char;
    }
    if (quoted) throw new Error('En tekst med citationstegn er ikke afsluttet.');
    if (fields.length || field) {
      fields.push(field);
      if (fields.some(value => value.trim() !== '')) rows.push({ line: rowLine, fields });
    }
    if (!rows.length) throw new Error('CSV-filen er tom.');
    const headers = rows.shift().fields.map(header => header.trim().toLocaleLowerCase('da'));
    if (!headers[0] || new Set(headers).size !== headers.length) throw new Error('CSV-filen mangler overskrifter eller har dublerede kolonnenavne.');
    return { delimiter, headers, rows: rows.map(row => ({ line: row.line, columnCount: row.fields.length, values: Object.fromEntries(headers.map((header, index) => [header, row.fields[index] ?? ''])) })) };
  }

  function stringify(headers, rows) {
    const escape = value => {
      const text = String(value ?? '');
      return /[;",\r\n]/.test(text) || /^\s|\s$/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
    };
    return `\uFEFF${[headers, ...rows.map(row => headers.map(header => row[header] ?? ''))].map(row => row.map(escape).join(';')).join('\r\n')}\r\n`;
  }

  window.QJCSV = { parse, stringify };
})();
