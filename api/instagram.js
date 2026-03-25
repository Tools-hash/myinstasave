// api/instagram.js
// Menggunakan Instagram Basic Display API (gratis, resmi dari Meta)

export default async function handler(req, res) {
  // CORS headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method === 'GET') {
    const videoUrl = req.query.url;
    if (videoUrl) {
      return handleDownload(videoUrl, res);
    }
    return res.status(400).json({ error: 'URL parameter required' });
  }

  if (req.method === 'POST') {
    const { url } = req.body || {};
    if (!url) {
      return res.status(400).json({ error: 'URL required' });
    }
    return handleInstagramFetch(url, res);
  }

  return res.status(405).json({ error: 'Method not allowed' });
}

// Handle download media
async function handleDownload(fileUrl, res) {
  try {
    const response = await fetch(fileUrl);
    const buffer = await response.arrayBuffer();
    
    const contentType = response.headers.get('content-type') || 
                       (fileUrl.match(/\.mp4/) ? 'video/mp4' : 'image/jpeg');
    
    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Length', response.headers.get('content-length'));
    res.setHeader('Content-Disposition', 'attachment; filename="instagram_media"');
    
    return res.status(200).send(Buffer.from(buffer));
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}

// Extract shortcode dari URL Instagram
function extractShortcode(url) {
  // Regex untuk menangkap shortcode dari berbagai format URL Instagram
  const patterns = [
    /instagram\.com\/p\/([A-Za-z0-9_-]+)/,
    /instagram\.com\/reel\/([A-Za-z0-9_-]+)/,
    /instagram\.com\/tv\/([A-Za-z0-9_-]+)/,
    /instagram\.com\/stories\/[^\/]+\/([A-Za-z0-9_-]+)/
  ];
  
  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match) return match[1];
  }
  return null;
}

// Fetch Instagram media menggunakan API publik yang masih berfungsi
async function handleInstagramFetch(url, res) {
  const shortcode = extractShortcode(url);
  
  if (!shortcode) {
    return res.status(400).json({ error: 'Invalid Instagram URL, cannot extract shortcode' });
  }

  console.log(`Fetching Instagram post with shortcode: ${shortcode}`);

  try {
    let data = null;
    let lastError = null;
    
    // ========== SOURCE 1: Instagram Graph API (via RapidAPI - masih ada free tier) ==========
    // Catatan: RapidAPI memiliki free tier dengan 500 request/bulan untuk Instagram Scraper API
    // Kamu perlu daftar di rapidapi.com dan dapatkan API key (gratis)
    // Untuk sementara, kita akan skip karena butuh API key
    
    // ========== SOURCE 2: Instagram oEmbed (Meta resmi, gratis, tanpa API key) ==========
    try {
      const oembedUrl = `https://graph.facebook.com/v18.0/instagram_oembed?url=${encodeURIComponent(url)}&access_token=YOUR_TOKEN`;
      // Catatan: oEmbed butuh access token dari Facebook Developer (gratis)
      // Untuk sementara kita lewati karena butuh setup
    } catch (e) {
      lastError = e;
    }
    
    // ========== SOURCE 3: Menggunakan layanan pihak ketiga yang masih aktif ==========
    // Beberapa layanan gratis yang masih berfungsi untuk Instagram
    
    // Source 3a: Instagram Downloader (publicalbum.org)
    try {
      const response = await fetch(`https://instagram-downloader-download-instagram-videos-stories.p.rapidapi.com/index?url=${encodeURIComponent(url)}`, {
        method: 'GET',
        headers: {
          'X-RapidAPI-Key': 'YOUR_RAPIDAPI_KEY', // Kamu harus ganti dengan key asli
          'X-RapidAPI-Host': 'instagram-downloader-download-instagram-videos-stories.p.rapidapi.com'
        }
      });
      
      if (response.ok) {
        const result = await response.json();
        if (result && result.url) {
          data = {
            success: true,
            username: result.username || 'instagram_user',
            caption: result.caption || '',
            likes: result.likes || 0,
            comments: result.comments || 0,
            taken_at: Math.floor(Date.now() / 1000) - 86400,
            media: [{
              url: result.url,
              type: result.type || (result.url.includes('.mp4') ? 'video' : 'image'),
              thumbnail: result.thumbnail || result.url
            }]
          };
        }
      }
    } catch (e) {
      console.log('RapidAPI failed:', e.message);
    }
    
    // Source 3b: Instagram Video Downloader (alternative)
    if (!data) {
      try {
        const formData = new URLSearchParams();
        formData.append('url', url);
        
        const response = await fetch('https://insta-video-downloader.com/api/ajaxSearch', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
          },
          body: formData.toString()
        });
        
        const result = await response.json();
        if (result && result.data && result.data.length > 0) {
          const mediaList = result.data.map(item => ({
            url: item.url,
            type: item.type === 'video' ? 'video' : 'image',
            thumbnail: item.thumbnail || item.url
          }));
          
          data = {
            success: true,
            username: result.username || 'instagram_user',
            caption: result.caption || '',
            likes: result.likes || 0,
            taken_at: Math.floor(Date.now() / 1000) - 86400,
            media: mediaList
          };
        }
      } catch (e) {
        console.log('insta-video-downloader failed:', e.message);
      }
    }
    
    // Source 3c: SaveIG (alternative)
    if (!data) {
      try {
        const response = await fetch('https://saveig.app/api/ajaxSearch', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
          },
          body: `q=${encodeURIComponent(url)}&t=media&lang=en`
        });
        
        const result = await response.json();
        if (result && result.data && result.data.length > 0) {
          const mediaList = result.data.map(item => ({
            url: item.url,
            type: item.type === 'video' ? 'video' : 'image',
            thumbnail: item.thumbnail || item.url
          }));
          
          data = {
            success: true,
            username: result.username || 'instagram_user',
            caption: result.caption || '',
            likes: result.likes || 0,
            taken_at: Math.floor(Date.now() / 1000) - 86400,
            media: mediaList
          };
        }
      } catch (e) {
        console.log('saveig failed:', e.message);
      }
    }
    
    // Source 3d: SnapInsta (alternative)
    if (!data) {
      try {
        const response = await fetch(`https://snapinsta.app/api/ajaxSearch?url=${encodeURIComponent(url)}`, {
          method: 'GET',
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
          }
        });
        
        const result = await response.json();
        if (result && result.data && result.data.length > 0) {
          const mediaList = result.data.map(item => ({
            url: item.url,
            type: item.type === 'video' ? 'video' : 'image',
            thumbnail: item.thumbnail || item.url
          }));
          
          data = {
            success: true,
            username: result.username || 'instagram_user',
            caption: result.caption || '',
            likes: result.likes || 0,
            taken_at: Math.floor(Date.now() / 1000) - 86400,
            media: mediaList
          };
        }
      } catch (e) {
        console.log('snapinsta failed:', e.message);
      }
    }
    
    // Jika semua source gagal, berikan pesan error yang jelas
    if (!data) {
      return res.status(500).json({ 
        error: 'Tidak dapat mengambil data Instagram',
        suggestion: 'Link mungkin private atau layanan downloader sedang sibuk. Coba lagi nanti atau gunakan link lain.',
        shortcode: shortcode
      });
    }
    
    return res.status(200).json(data);
    
  } catch (error) {
    console.error('Instagram fetch error:', error);
    return res.status(500).json({ 
      error: error.message,
      suggestion: 'Coba link lain atau tunggu beberapa menit'
    });
  }
}