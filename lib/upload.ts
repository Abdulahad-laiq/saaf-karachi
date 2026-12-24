import imageCompression from "browser-image-compression";
import { supabase } from "./supabase";

/** Shrinks a photo (which also drops its hidden GPS data) and uploads it to the user's folder. */
export async function uploadPhoto(file: File, userId: string) {
  let small: Blob;
  try {
    small = await imageCompression(file, {
      maxWidthOrHeight: 1280,
      maxSizeMB: 0.8,
      fileType: "image/jpeg",
      useWebWorker: false,
    });
  } catch {
    throw new Error("That photo could not be read. Try a JPG or PNG.");
  }
  const path = `${userId}/${crypto.randomUUID()}.jpg`;
  const { error } = await supabase.storage
    .from("photos")
    .upload(path, small, { contentType: "image/jpeg" });
  if (error) throw new Error("The photo did not upload. Check your connection and try again.");
  return path;
}
