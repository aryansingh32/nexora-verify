import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { ImagePlus, QrCode, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { buildUpiPaymentUri } from "@/lib/enquiry-status";
import { processQrImageFile } from "@/lib/qr-image";

interface QrUploadFieldProps {
  customQrUrl: string;
  onCustomQrChange: (val: string) => void;
  upiId: string;
  amount?: number | null;
  note?: string | null;
  idPrefix?: string;
}

export function QrUploadField({
  customQrUrl,
  onCustomQrChange,
  upiId,
  amount,
  note,
  idPrefix = "qr-upload",
}: QrUploadFieldProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [processing, setProcessing] = useState(false);
  const [generatedQr, setGeneratedQr] = useState("");

  useEffect(() => {
    let active = true;
    if (customQrUrl || !upiId.trim()) {
      setGeneratedQr("");
      return;
    }
    const uri = buildUpiPaymentUri({
      upiId: upiId.trim(),
      amount: amount && amount > 0 ? amount : 0,
      ...(note ? { note } : {}),
    });
    // When amount is 0 or unset, omit am parameter so any-amount UPI scan works cleanly
    const cleanUri =
      amount && amount > 0
        ? uri
        : `upi://pay?pa=${encodeURIComponent(upiId.trim())}&pn=${encodeURIComponent("Nexora Digital Solutions")}&cu=INR`;

    QRCode.toDataURL(cleanUri, {
      width: 200,
      margin: 1,
      color: { dark: "#0f172a", light: "#ffffff" },
    })
      .then((url) => {
        if (active) setGeneratedQr(url);
      })
      .catch(() => {
        if (active) setGeneratedQr("");
      });
    return () => {
      active = false;
    };
  }, [amount, customQrUrl, note, upiId]);

  async function handleFilePicked(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setProcessing(true);
    try {
      const dataUrl = await processQrImageFile(file);
      onCustomQrChange(dataUrl);
      toast.success("Custom QR image loaded from gallery.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not process QR image.");
    } finally {
      setProcessing(false);
    }
  }

  const previewSrc = customQrUrl || generatedQr;

  return (
    <div className="w-full min-w-0 space-y-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <Label htmlFor={`${idPrefix}-url`} className="text-sm font-semibold text-slate-900">
            Payment QR Code (Upload from Gallery or Auto-Generate)
          </Label>
          <p className="mt-0.5 text-xs text-slate-500">
            Upload your GPay / PhonePe / Paytm / Bank QR image directly from your device gallery, or leave blank to auto-generate from the UPI ID.
          </p>
        </div>
      </div>

      <div className="grid min-w-0 items-center gap-4 sm:grid-cols-[150px_minmax(0,1fr)]">
        <div className="mx-auto flex h-36 w-36 shrink-0 flex-col items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-white p-2 sm:mx-0">
          {previewSrc ? (
            <img
              src={previewSrc}
              alt="Payment QR preview"
              className="h-full w-full object-contain"
            />
          ) : (
            <div className="flex flex-col items-center gap-1.5 text-center text-[11px] text-slate-400">
              <QrCode className="h-7 w-7" />
              <span>No QR preview yet</span>
            </div>
          )}
        </div>

        <div className="min-w-0 space-y-2.5">
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              onChange={handleFilePicked}
              className="hidden"
            />
            <Button
              type="button"
              variant="outline"
              disabled={processing}
              onClick={() => fileRef.current?.click()}
              className="min-h-[44px] w-full whitespace-normal bg-white text-center sm:min-h-[40px] sm:w-auto sm:whitespace-nowrap"
            >
              <ImagePlus className="mr-1.5 h-4 w-4 shrink-0" />
              <span>{processing ? "Loading QR..." : "Upload QR from Gallery"}</span>
            </Button>

            {customQrUrl && (
              <Button
                type="button"
                variant="outline"
                onClick={() => onCustomQrChange("")}
                className="min-h-[44px] w-full whitespace-normal bg-white text-center text-red-600 hover:bg-red-50 hover:text-red-700 sm:min-h-[40px] sm:w-auto sm:whitespace-nowrap"
              >
                <Trash2 className="mr-1.5 h-4 w-4 shrink-0" />
                <span>Remove Uploaded QR</span>
              </Button>
            )}
          </div>

          <div className="min-w-0 space-y-1">
            <Label htmlFor={`${idPrefix}-url`} className="text-xs text-slate-600">
              Or paste Custom QR Image URL (optional)
            </Label>
            <Input
              id={`${idPrefix}-url`}
              value={customQrUrl.startsWith("data:") ? "(Uploaded image from gallery)" : customQrUrl}
              onChange={(e) => {
                const v = e.target.value;
                if (v !== "(Uploaded image from gallery)") {
                  onCustomQrChange(v);
                }
              }}
              placeholder="https://... (leave blank to use uploaded QR or UPI ID)"
              className="h-11 w-full min-w-0 bg-white text-base sm:h-9 sm:text-xs"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
