'use client';
import { useEffect, useRef, useState } from 'react';

// Sélecteur de photo : aperçu, choix depuis la galerie ou prise de photo avec la caméra.
// Le téléphone ou le navigateur demande alors l'autorisation d'accéder aux photos ou à la caméra.
export default function PhotoPicker({ name = 'photo', label = "Photo d'identité *" }) {
  const input = useRef(null);
  const [preview, setPreview] = useState('');
  const [msg, setMsg] = useState('');

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  function open(useCamera) {
    setMsg('');
    if (useCamera) input.current.setAttribute('capture', 'user');
    else input.current.removeAttribute('capture');
    input.current.click();
  }

  function onChange(e) {
    const f = e.target.files?.[0];
    if (!f) return;
    if (!['image/jpeg', 'image/png'].includes(f.type)) {
      setMsg('Photo : JPG ou PNG uniquement.'); e.target.value = ''; setPreview(''); return;
    }
    if (f.size > 4 * 1024 * 1024) {
      setMsg('Photo trop lourde (4 Mo maximum).'); e.target.value = ''; setPreview(''); return;
    }
    setPreview(URL.createObjectURL(f));
  }

  return (
    <div className="photo-pick">
      <span className="pp-label">{label}</span>
      <div className="pp-row">
        {preview ? <img src={preview} alt="Aperçu de la photo" className="pp-preview" /> : <div className="pp-preview pp-empty">Aucune photo</div>}
        <div className="pp-btns">
          <button type="button" className="pp-btn" onClick={() => open(false)}>Choisir dans mes photos</button>
          <button type="button" className="pp-btn alt" onClick={() => open(true)}>Prendre une photo</button>
        </div>
      </div>
      <p className="pp-help">Votre téléphone ou navigateur vous demandera l'autorisation d'accéder à vos photos (ou à la caméra). Acceptez pour continuer. JPG ou PNG, 4 Mo maximum.</p>
      {msg && <p className="err">{msg}</p>}
      <input ref={input} type="file" name={name} accept="image/jpeg,image/png" onChange={onChange} style={{ display: 'none' }} />
    </div>
  );
}
