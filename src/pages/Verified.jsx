import React, { useEffect, useState } from 'react';

export default function Verified() {
  const [status, setStatus] = useState(null);

  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const verified = urlParams.get('verified');
    const reason = urlParams.get('reason');

    if (verified === '1') {
      setStatus({ type: 'success', text: '✅ Verification successful! You can now log in.' });
    } else {
      setStatus({ type: 'error', text: `❌ Verification failed. Reason: ${reason || 'unknown'}` });
    }
  }, []);

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-gray-900 text-white p-6">
      {status && (
        <div
          className={
            status.type === 'success'
              ? 'bg-green-500 text-white px-4 py-2 rounded mb-4'
              : 'bg-red-500 text-white px-4 py-2 rounded mb-4'
          }
        >
          {status.text}
        </div>
      )}
      <p className="text-sm opacity-80">
        You can proceed to log in from the navigation.
      </p>
    </div>
  );
}
