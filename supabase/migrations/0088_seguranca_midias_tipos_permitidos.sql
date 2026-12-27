-- Bucket de mídias aceita só imagens, PDF, áudio e vídeo (bloqueia HTML, scripts e executáveis).
update storage.buckets set allowed_mime_types = array['image/*','application/pdf','audio/*','video/*'] where id = 'midias';
