/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        clinical: {
          canvas: '#F8FAFC',
          surface: '#FFFFFF',
          border: '#E2E8F0',
          card: '#FFFFFF',
          cardHover: '#F8FAFC',
          emerald: '#10B981',
          amber: '#F59E0B',
          coral: '#EF4444',
          blue: '#2563EB',
          indigo: '#4F46E5',
          slate: '#0F172A',
          muted: '#64748B',
        },
        neuro: {
          dark: '#070b14',
          card: '#0f172a',
          cardHover: '#1e293b',
          border: '#1e293b',
          cyan: '#00f5d4',
          glow: '#00e5ff',
          neon: '#38bdf8',
          accent: '#2563eb',
          emerald: '#10b981',
          alert: '#ef4444',
          warn: '#f59e0b',
        },
      },
      fontFamily: {
        mono: ['SF Mono', 'JetBrains Mono', 'Fira Code', 'monospace'],
        sans: ['SF Pro Display', 'Inter', '-apple-system', 'BlinkMacSystemFont', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        'luxury': '0 10px 30px -4px rgba(15, 23, 42, 0.06), 0 4px 10px -2px rgba(15, 23, 42, 0.03)',
        'luxury-hover': '0 20px 40px -8px rgba(15, 23, 42, 0.10), 0 8px 16px -4px rgba(15, 23, 42, 0.04)',
        'luxury-targeted': '0 20px 44px -8px rgba(37, 99, 235, 0.22), 0 8px 20px -4px rgba(37, 99, 235, 0.12)',
        'luxury-alert': '0 20px 44px -8px rgba(239, 68, 68, 0.22), 0 8px 20px -4px rgba(239, 68, 68, 0.12)',
        'glow-cyan': '0 0 25px -5px rgba(0, 245, 212, 0.4)',
        'glow-neon': '0 0 30px -5px rgba(56, 189, 248, 0.45)',
        'glow-emerald': '0 0 25px -5px rgba(16, 185, 129, 0.4)',
        'glow-alert': '0 0 30px -5px rgba(239, 68, 68, 0.5)',
      },
      animation: {
        'pulse-subtle': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'ping-slow': 'ping 2.5s cubic-bezier(0, 0, 0.2, 1) infinite',
      },
    },
  },
  plugins: [],
};

