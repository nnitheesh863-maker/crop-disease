import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

/**
 * Reusable password/secret input with show/hide eye toggle.
 */
export default function PasswordInput({ style, ...props }) {
  const [visible, setVisible] = useState(false);

  return (
    <div style={{ position: 'relative', width: '100%' }}>
      <input
        {...props}
        type={visible ? 'text' : 'password'}
        className="input-field"
        style={{ paddingRight: 44, ...style }}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? 'Hide password' : 'Show password'}
        title={visible ? 'Hide password' : 'Show password'}
        style={{
          position: 'absolute',
          right: 8,
          top: '50%',
          transform: 'translateY(-50%)',
          width: 32,
          height: 32,
          borderRadius: 9,
          border: 0,
          background: 'transparent',
          color: visible ? '#4ade80' : '#86efacaa',
          display: 'grid',
          placeItems: 'center',
          cursor: 'pointer',
          transition: 'color 0.18s ease, background 0.18s ease',
        }}
      >
        {visible ? <EyeOff size={17} /> : <Eye size={17} />}
      </button>
    </div>
  );
}
