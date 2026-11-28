interface HudProps {
    status: string;
}

export function Hud({ status }: HudProps){
    return (
        <div
            style={{
                position: 'fixed',
                top: 12,
                left: 12,
                padding: '8px 12px',
                background: 'rgba(15, 17, 23, 0.8)',
                border: '1px solid #2b3245',
                borderRadius: 6,
                color: '#e6edf3',
                fontFamily: 'monospace',
                fontSize: 13,
                pointerEvents: 'none',
            }}
        >
            <strong>DeepRift</strong> — {status}
        </div>
    )
}