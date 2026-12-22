import dgram from "node:dgram";
import os from "node:os";
import { NextResponse } from "next/server";

// The laptop's Wi-Fi address, so the day 5 QR code can send a phone on the same Wi-Fi to this
// server. It only answers pages opened on the laptop itself.
export async function GET(req: Request) {
  const host = (req.headers.get("host") ?? "").replace(/:\d+$/, "");
  if (!["localhost", "127.0.0.1", "[::1]"].includes(host)) return NextResponse.json({ address: null });
  return NextResponse.json({ address: (await routedAddress()) ?? interfaceAddress() });
}

// The address this computer uses to reach the internet. Connecting a UDP socket sends nothing.
function routedAddress(): Promise<string | null> {
  return new Promise((resolve) => {
    const socket = dgram.createSocket("udp4");
    const finish = (address: string | null) => {
      try {
        socket.close();
      } catch {
        /* already closed */
      }
      resolve(address && address !== "0.0.0.0" ? address : null);
    };
    socket.once("error", () => finish(null));
    socket.connect(53, "1.1.1.1", () => {
      try {
        finish(socket.address().address);
      } catch {
        finish(null);
      }
    });
  });
}

// Without internet: the first IPv4 address on a real network adapter.
function interfaceAddress(): string | null {
  const virtual = /vethernet|virtualbox|vmware|wsl|loopback|bluetooth|docker/i;
  for (const [name, list] of Object.entries(os.networkInterfaces())) {
    if (virtual.test(name)) continue;
    const ipv4 = list?.find((a) => a.family === "IPv4" && !a.internal && !a.address.startsWith("169.254."));
    if (ipv4) return ipv4.address;
  }
  return null;
}
