// Cada fichero de pruebas en su propio entorno: los vi.mock no se contagian.
import { defineConfig } from 'vitest/config';

export default defineConfig({ test: { isolate: true } });
