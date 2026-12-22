import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '../App';

describe('KineFuerza v1.1.0 Mobile UI End-to-End Flow', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('opens daily Plan/Calendar, navigates Casa/Gym routines, runs guided workout, and uses smart Coach IA', async () => {
    const user = userEvent.setup();
    render(<App />);

    // Plan tab renders first with multi-week calendar & reminders
    expect(screen.getByText(/Ruta de 8\+ semanas/i)).toBeInTheDocument();
    expect(screen.getByText(/Recordatorios diarios/i)).toBeInTheDocument();

    // Go to Rutinas tab
    await user.click(screen.getByRole('button', { name: /^Rutinas$/i }));
    expect(screen.getByText('Recuperar base en casa')).toBeInTheDocument();

    // Switch to Gym tab and verify Gym routines render
    await user.click(screen.getByRole('tab', { name: /Gym/i }));
    expect(screen.getByText('Transición segura al gym')).toBeInTheDocument();
    expect(screen.getByText(/Gym A · Pierna y Cadera Guiada/i)).toBeInTheDocument();

    // Switch back to Home and start first routine (Movilidad 10m or Casa 1)
    await user.click(screen.getByRole('tab', { name: /En Casa/i }));
    await user.click(screen.getAllByRole('button', { name: /Iniciar sesión/i })[0]);

    // Pre-workout check-in screen
    expect(screen.getByText(/Check-in previo/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Comenzar entrenamiento guiado/i }));

    // Active guided workout set screen
    expect(screen.getByText(/DERECHO \(Prioridad\)/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Completar serie 1 de/i }));

    // Rest timer appears automatically
    expect(screen.getByText(/Descanso entre series/i)).toBeInTheDocument();

    // Open Coach IA tab and ask smart contextual question
    await user.click(screen.getByRole('button', { name: /^Coach IA$/i }));
    await user.click(screen.getByRole('button', { name: /Qué me toca hacer hoy/i }));
    expect(await screen.findByText(/Avance semanal/i)).toBeInTheDocument();
  });
});
