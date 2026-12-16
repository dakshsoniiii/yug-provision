export const API_BASE = (import.meta.env.VITE_API_BASE || '/api').replace(/\/$/, '');

export async function apiFetch(path, options = {}) {
  const { adminPin, userToken, body, headers = {}, ...rest } = options;
  const isFormData = body instanceof FormData;
  const finalHeaders = { ...headers };
  if (!isFormData && body !== undefined && !finalHeaders['Content-Type']) {
    finalHeaders['Content-Type'] = 'application/json';
  }
  if (adminPin) {
    finalHeaders['x-admin-pin'] = adminPin;
  }
  const token = userToken !== undefined ? userToken : localStorage.getItem('yug_user_token');
  if (token) {
    finalHeaders['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...rest,
    headers: finalHeaders,
    body: isFormData ? body : body !== undefined ? JSON.stringify(body) : undefined,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export async function uploadFiles(files) {
  const fd = new FormData();
  for (const f of files) {
    fd.append('images', f);
  }
  return apiFetch('/upload/images', { method: 'POST', body: fd });
}

export async function uploadBase64Image(dataUrl, filename = 'pasted') {
  return apiFetch('/upload/base64', { method: 'POST', body: { dataUrl, filename } });
}
