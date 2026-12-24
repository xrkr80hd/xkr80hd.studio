// Sends one Merry Chrih-Muss counter event. Never throws and never blocks the page.
export function merryTrack(event, extra = {}) {
  try {
    const request_id = crypto.randomUUID();
    fetch('/api/merry/track', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ request_id, event, ...extra }) }).catch(() => {});
  } catch {}
}

// Where a visit came from: ?ref= / ?utm_source= first, then the referring site, else "direct".
export function merrySource() {
  try {
    const params = new URLSearchParams(window.location.search);
    const tagged = params.get('ref') || params.get('utm_source');
    if (tagged) return tagged;
    if (!document.referrer) return 'direct';
    const host = new URL(document.referrer).hostname.replace(/^www\./, '');
    if (host === window.location.hostname.replace(/^www\./, '')) return 'xrkr80hd.studio';
    if (/(^|\.)facebook\.com$|(^|\.)fb\.com$|^l\.facebook\.com$/.test(host)) return 'facebook.com';
    if (/(^|\.)instagram\.com$/.test(host)) return 'instagram.com';
    if (/(^|\.)t\.co$|(^|\.)x\.com$|(^|\.)twitter\.com$/.test(host)) return 'x.com';
    if (/(^|\.)google\./.test(host)) return 'google';
    return host;
  } catch { return 'direct'; }
}
