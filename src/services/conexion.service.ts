import { spawn } from "node:child_process";

const TIMEOUT_MS = 10_000;

export function hostsPermitidos(): string[] {
  return (process.env.HOSTS_PROVEEDORES ?? "localhost,127.0.0.1")
    .split(",")
    .map((host) => host.trim())
    .filter(Boolean);
}

export function estaPermitido(host: string): boolean {
  return hostsPermitidos().includes(host);
}

function argumentosPing(host: string): string[] {
  return process.platform === "win32"
    ? ["-n", "1", "-w", "2000", host]
    : ["-c", "1", "-W", "2", host];
}

/**
 * Hace un ping al host. El host ya llegó validado (formato y lista blanca) y
 * se pasa como argumento separado, sin shell. Solo se informa si respondió:
 * la salida del comando se descarta.
 */
export function probarConexion(host: string): Promise<boolean> {
  return new Promise((resolve) => {
    const proceso = spawn("ping", argumentosPing(host), {
      shell: false,
      timeout: TIMEOUT_MS,
      stdio: "ignore",
    });

    proceso.on("error", () => resolve(false));
    proceso.on("close", (codigo) => resolve(codigo === 0));
  });
}
