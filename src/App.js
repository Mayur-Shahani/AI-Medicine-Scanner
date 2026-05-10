import React, { useState, useRef, useCallback } from 'react';
import Webcam from "react-webcam";
import Tesseract from 'tesseract.js';
import { Camera, RefreshCw, Pill, AlertCircle, Info, Activity, ShieldAlert } from 'lucide-react';

export default function App() {
  const webcamRef = useRef(null);
  const [image, setImage] = useState(null);
  const [loading, setLoading] = useState(false);
  const [medicineData, setMedicineData] = useState(null);

  // Camera screenshot function
  const capture = useCallback(() => {
    const imageSrc = webcamRef.current.getScreenshot();
    setImage(imageSrc);
    scanImage(imageSrc);
  }, [webcamRef]);

  const scanImage = async (img) => {
    setLoading(true);
    setMedicineData(null);

    try {
      // Tesseract ko batana ke sirf English parhe aur 'fast' mode use kare
      const { data: { text, confidence } } = await Tesseract.recognize(img, 'eng', {
        logger: m => console.log(m),
      });

      // Agar confidence 50% se kam hai toh warning dena
      if (confidence < 40) {
        setMedicineData({ error: "Picture thori dhundli hai, dobara koshish karein." });
        setLoading(false);
        return;
      }

      // Text cleaning: Fuzool symbols hatana
      const cleanText = text.replace(/[^a-zA-Z0-9\s]/g, "");

      // Sabse lambay words ki list nikalna (Aksar brand name bada hota hai)
      const words = cleanText.split(/\s+/).filter(w => w.length > 4);

      // API call for the best possible word
      if (words.length > 0) {
        fetchMedicineInfo(words[0]); // Pehle sabse clear word try karein
      } else {
        setMedicineData({ error: "Medicine ka naam nahi mil saka." });
      }

    } catch (err) {
      setMedicineData({ error: "Scanning mein masla hua." });
    }
    setLoading(false);
  };

  const fetchMedicineInfo = async (text) => {
    // 1. Text ko lines mein baant kar sabse pehli 2-3 lines par focus karna
    const lines = text.split('\n').map(l => l.trim()).filter(l => l.length > 3);

    // 2. Aksar brand name box par sabse bada likha hota hai
    // Hum sirf woh words nikalenge jo sirf letters hain
    let possibleNames = lines.join(' ').replace(/[^a-zA-Z ]/g, "").split(' ');

    // Sabse lamba word dhoondna (e.g., Aldactone)
    const query = possibleNames.reduce((a, b) => a.length > b.length ? a : b, "");

    if (query.length < 4) {
      setMedicineData({ error: "Naam saaf nahi parha gaya. Box ko thora qareeb laayein." });
      setLoading(false);
      return;
    }

    try {
      // API call mein exact match ki koshish
      const response = await fetch(`https://api.fda.gov/drug/label.json?search=openfda.brand_name:"${query}"&limit=1`);
      const data = await response.json();

      if (data.results) {
        setMedicineData(data.results[0]);
      } else {
        // Agar exact nahi mila toh wildcard search
        const fallback = await fetch(`https://api.fda.gov/drug/label.json?search=openfda.brand_name:${query}*&limit=1`);
        const fallbackData = await fallback.json();
        if (fallbackData.results) {
          setMedicineData(fallbackData.results[0]);
        } else {
          setMedicineData({ error: `"${query}" ki details nahi milin.` });
        }
      }
    } catch (err) {
      setMedicineData({ error: "Network error!" });
    }
    setLoading(false);
  };
  return (
    <div style={{
      minHeight: '100vh',
      background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '20px',
      fontFamily: "'Segoe UI', Tahoma, Geneva, Verdana, sans-serif"
    }}>

      {/* Antigravity Floating Glass Card */}
      <div style={{
        backgroundColor: 'rgba(255, 255, 255, 0.85)',
        backdropFilter: 'blur(15px)',
        padding: '35px',
        borderRadius: '35px',
        boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)',
        maxWidth: '500px',
        width: '100%',
        border: '1px solid rgba(255, 255, 255, 0.3)'
      }}>

        <header style={{ textAlign: 'center', marginBottom: '25px' }}>
          <h1 style={{ color: '#1e3a8a', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '12px', margin: '0' }}>
            <Pill size={32} color="#2563eb" /> MedScanner AI
          </h1>
          <p style={{ color: '#64748b', fontSize: '14px', marginTop: '5px' }}>Instant Medicine Information</p>
        </header>

        {/* Camera Feed Section */}
        <div style={{ position: 'relative', borderRadius: '25px', overflow: 'hidden', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.2)', backgroundColor: '#000' }}>
          {!image ? (
            <Webcam audio={false} ref={webcamRef} screenshotFormat="image/jpeg" style={{ width: '100%', display: 'block' }} />
          ) : (
            <img src={image} alt="captured" style={{ width: '100%', display: 'block' }} />
          )}

          <button
            onClick={image ? () => setImage(null) : capture}
            style={{
              position: 'absolute',
              bottom: '20px',
              left: '50%',
              transform: 'translateX(-50%)',
              backgroundColor: '#2563eb',
              color: 'white',
              border: 'none',
              padding: '18px',
              borderRadius: '50%',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 4px 15px rgba(37, 99, 235, 0.4)'
            }}
          >
            {image ? <RefreshCw size={24} /> : <Camera size={24} />}
          </button>
        </div>

        {loading && (
          <div style={{ textAlign: 'center', marginTop: '20px' }}>
            <div style={{ color: '#2563eb', fontWeight: 'bold', animation: 'pulse 1.5s infinite' }}>Analyzing Medicine Details...</div>
          </div>
        )}

        {/* Detailed Results Section */}
        {medicineData && (
          <div style={{
            marginTop: '25px',
            backgroundColor: 'rgba(255, 255, 255, 0.6)',
            padding: '20px',
            borderRadius: '20px',
            border: '1px solid #e2e8f0',
            maxHeight: '450px',
            overflowY: 'auto',
            textAlign: 'left'
          }}>
            {medicineData.error ? (
              <div style={{ color: '#ef4444', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <AlertCircle size={20} /> {medicineData.error}
              </div>
            ) : (
              <>
                <div style={{ marginBottom: '15px', borderBottom: '2px solid #2563eb', paddingBottom: '10px' }}>
                  <h2 style={{ color: '#1e3a8a', margin: '0', fontSize: '22px' }}>{medicineData.openfda?.brand_name?.[0]}</h2>
                  <span style={{ fontSize: '14px', color: '#3b82f6', fontWeight: '600' }}>Generic: {medicineData.openfda?.generic_name?.[0]}</span>
                </div>

                <div style={{ marginBottom: '18px' }}>
                  <h4 style={{ color: '#1e293b', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '15px', marginBottom: '5px' }}>
                    <Info size={16} color="#2563eb" /> Indications & Usage
                  </h4>
                  <p style={{ fontSize: '13px', color: '#475569', lineHeight: '1.6', margin: '0' }}>{medicineData.indications_and_usage?.[0] || "No information available."}</p>
                </div>

                {medicineData.dosage_and_administration && (
                  <div style={{ marginBottom: '18px' }}>
                    <h4 style={{ color: '#1e293b', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '15px', marginBottom: '5px' }}>
                      <Activity size={16} color="#059669" /> Dosage & Administration
                    </h4>
                    <p style={{ fontSize: '13px', color: '#475569', lineHeight: '1.6', margin: '0' }}>{medicineData.dosage_and_administration?.[0]}</p>
                  </div>
                )}

                {medicineData.adverse_reactions && (
                  <div style={{ marginBottom: '10px' }}>
                    <h4 style={{ color: '#b91c1c', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '15px', marginBottom: '5px' }}>
                      <ShieldAlert size={16} color="#b91c1c" /> Side Effects
                    </h4>
                    <p style={{ fontSize: '13px', color: '#475569', lineHeight: '1.6', margin: '0' }}>{medicineData.adverse_reactions?.[0]}</p>
                  </div>
                )}

                <p style={{ fontSize: '10px', color: '#94a3b8', marginTop: '20px', textAlign: 'center', borderTop: '1px solid #e2e8f0', pt: '10px' }}>
                  *Information sourced from FDA. Consult a doctor before use.
                </p>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}