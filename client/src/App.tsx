import { useEffect, useRef, useState } from 'react'
import { GameEngine } from './game/GameEngine'
import { Hud } from './ui/Hud'

export function App() {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const [status, setStatus] = useState('Disconnected');

    useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const handleResize = () => {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
    };

    handleResize();
    window.addEventListener('resize', handleResize);

    const engine = new GameEngine(canvas, setStatus);
    engine.start();

    return () => {
        window.removeEventListener('resize', handleResize);
        engine.destroy();
    };
    }, []);

    return (
    <>
        <canvas ref={canvasRef} style={{ display: 'block' }} />
        <Hud status={status} />
    </>
    );
}