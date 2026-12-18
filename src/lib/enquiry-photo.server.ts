import { supabaseAdmin } from "@/integrations/supabase/client.server";

export function certificatePhotoStorage() {
  return supabaseAdmin.storage.from("enquiry-certificate-photos");
}

export async function signCertificatePhoto(path: string) {
  const { data, error } = await certificatePhotoStorage().createSignedUrl(path, 300);
  if (error || !data) throw new Error("Could not open the certificate photo. Try again.");
  return data.signedUrl;
}

export async function removeCertificatePhoto(path: string) {
  const { error } = await certificatePhotoStorage().remove([path]);
  if (error) console.error("Certificate photo cleanup failed", error.message);
}

export async function removeUnattachedCertificatePhoto(path: string) {
  const { data, error } = await supabaseAdmin
    .from("certificates")
    .select("id")
    .eq("certificate_photo_path", path)
    .limit(1);
  if (!error && data.length === 0) await removeCertificatePhoto(path);
}
