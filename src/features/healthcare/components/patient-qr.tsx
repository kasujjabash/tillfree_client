"use client";

import { Download, Printer } from "lucide-react";
import { QRCodeCanvas, QRCodeSVG } from "qrcode.react";
import { useRef, useSyncExternalStore } from "react";

import { Panel } from "@/components/data-display/panel";
import { Button } from "@/components/ui/button";
import { useWorkspace } from "@/features/workspace/workspace-provider";
import { type PatientRecord, saveFile } from "../patients";

const never = () => () => undefined;

/** The address of the profile: opening it still takes a sign-in with access to this patient. */
function useProfileAddress(id: string) {
  const { href } = useWorkspace();
  const origin = useSyncExternalStore(
    never,
    () => window.location.origin,
    () => "",
  );
  return `${origin}${href(`healthcare/patients/${id}`)}`;
}

export function MiniQr({ patient }: { patient: PatientRecord }) {
  const address = useProfileAddress(patient.id);
  return (
    <div className="flex items-center gap-3 rounded-xl border px-3.5 py-2.5">
      <QRCodeSVG value={address} size={40} fgColor="#14213d" title="Patient QR code" />
      <div className="text-meta">
        <p className="text-label">Patient QR</p>
        <p className="mt-0.5 font-mono text-secondary-foreground">{patient.number}</p>
      </div>
    </div>
  );
}

export function QrPanel({ patient }: { patient: PatientRecord }) {
  const address = useProfileAddress(patient.id);
  const { organisation } = useWorkspace();
  const canvas = useRef<HTMLCanvasElement>(null);

  function print() {
    const frame = document.createElement("iframe");
    frame.style.cssText = "position:fixed;width:0;height:0;border:0";
    document.body.append(frame);
    const page = frame.contentDocument!;
    const image = page.createElement("img");
    image.style.width = "50mm";
    const lines = [patient.number, organisation.name].map((text) => {
      const line = page.createElement("p");
      line.textContent = text;
      line.style.cssText = "margin:2mm 0 0;font:600 11pt sans-serif";
      return line;
    });
    page.body.style.textAlign = "center";
    page.body.append(image, ...lines);
    image.onload = () => {
      frame.contentWindow!.onafterprint = () => frame.remove();
      frame.contentWindow!.print();
    };
    image.src = canvas.current!.toDataURL("image/png");
  }

  return (
    <Panel className="px-5 py-5">
      <h2 className="text-card-title">QR identification</h2>
      <p className="mt-0.5 text-meta text-muted-foreground">Opens this profile for signed-in staff. No patient data is in the code.</p>
      <div className="mx-auto mt-4 flex w-full max-w-60 flex-col items-center rounded-xl border px-6 py-6 shadow-card">
        <QRCodeCanvas ref={canvas} value={address} size={640} marginSize={1} fgColor="#14213d" style={{ width: 144, height: 144 }} title="Patient QR code" />
        <p className="mt-3 font-mono text-meta">{patient.number}</p>
        <p className="mt-1.5 text-meta text-muted-foreground">Patient identification</p>
      </div>
      <div className="mt-4 flex flex-wrap justify-center gap-2.5">
        <Button variant="outline" size="action" onClick={() => canvas.current?.toBlob((blob) => blob && saveFile(`${patient.number}-qr.png`, blob))}>
          <Download aria-hidden />
          Download
        </Button>
        <Button variant="outline" size="action" onClick={print}>
          <Printer aria-hidden />
          Print
        </Button>
      </div>
    </Panel>
  );
}
