import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '../App';

describe('KineFuerza Mobile UI End-to-End Flow', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('switches between Home and Gym, runs a guided workout with rest timer, and queries offline assistant', async () => {
    const user = userEvent.setup();
    render(<App />);

    // Home section renders
    expect(screen.getByText('Recuperar base en casa')).toBeInTheDocument();
    expect(screen.getByText(/Casa 1 · Base Articular/i)).toBeInTheDocument();

    // Switch to Gym tab and verify Gym routines render
    await user.click(screen.getByRole('tab', { name: /Gym/i }));
    expect(screen.getByText('Transición segura al gym')).toBeInTheDocument();
    expect(screen.getByText(/Gym A · Pierna y Cadera Guiada/i)).toBeInTheDocument();

    // Switch back to Home and start Casa 1
    await user.click(screen.getByRole('tab', { name: /En Casa/i }));
    await user.click(screen.getAllByRole('button', { name: /Iniciar sesión/i })[0]);

    // Pre-workout check-in screen
    expect(screen.getByText(/Check-in previo/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Comenzar entrenamiento guiado/i }));

    // Active guided workout set screen (unilateral Short Foot)
    expect(screen.getByText(/DERECHO \(Prioridad\)/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Completar serie 1 de 3/i }));

    // Rest timer appears automatically
    expect(screen.getByText(/Descanso entre series/i)).toBeInTheDocument();

    // Open offline assistant tab and ask about nerve pain
    await user.click(screen.getByRole('button', { name: /^Asistente$/i }));
    await user.click(screen.getByRole('button', { name: /nervio al bajar/i }));
    expect(screen.getByText(/Alerta de protección neural y lumbar/i)).toBeInTheDocument();
  });
});
