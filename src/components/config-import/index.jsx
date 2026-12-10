import { useState } from 'react';
import { ConfigImportError, importConfig } from '../../helpers/import-config.js';
import './config-import.css';

const ConfigImport = ({ onImport }) => {
  const [text, setText] = useState('');
  const [message, setMessage] = useState(null);
  const [isReading, setIsReading] = useState(false);

  const readFile = async ({ target }) => {
    const [file] = target.files;
    if (!file) return;
    target.value = '';
    setIsReading(true);
    setMessage(null);
    try {
      setText(await file.text());
    } catch (error) {
      setMessage({ error: true, text: `Could not read ${file.name}: ${error.message}` });
    } finally {
      setIsReading(false);
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    let mappings;
    try {
      mappings = importConfig(text);
    } catch (error) {
      if (!(error instanceof ConfigImportError)) throw error;
      setMessage({ error: true, text: error.message });
      return;
    }
    onImport(mappings);
    setMessage({ text: `Imported ${mappings.length} ${mappings.length === 1 ? 'mapping' : 'mappings'}.` });
  };

  return (
    <details className="config-import">
      <summary>Import existing config</summary>
      <form onSubmit={handleSubmit}>
        <p>Paste an XML LaunchAgent plist or a hidutil UserKeyMapping payload, or choose a file. Import replaces the current mappings.</p>
        <label>
          Config file
          <input type="file" accept=".plist,.json,.txt,.xml" onChange={readFile} disabled={isReading} />
        </label>
        <label>
          Config text
          <textarea
            rows={5}
            value={text}
            onChange={({ target }) => {
              setText(target.value);
              setMessage(null);
            }}
            disabled={isReading}
          />
        </label>
        <button type="submit" disabled={isReading}>Import mappings</button>
        {message && <p role={message.error ? 'alert' : 'status'}>{message.text}</p>}
      </form>
    </details>
  );
};

export default ConfigImport;
