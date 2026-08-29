const WebSocket = require('ws');

// تغيير المنفذ إلى 80 ليتوافق مع المنافذ القياسية المسموحة
const PORT = process.env.PORT || 80;
const wss = new WebSocket.Server({ port: PORT });

const rooms = {};

console.log(`[WithMe Server] *6 Tunnel Server running on port ${PORT}`);

wss.on('connection', (ws) => {
    let currentRoom = null;

    ws.on('message', (message) => {
        try {
            if (typeof message === 'string' || message instanceof String) {
                const data = JSON.parse(message);

                if (data.type === 'JOIN') {
                    const roomId = data.roomId;
                    currentRoom = roomId;

                    if (!rooms[roomId]) {
                        rooms[roomId] = [];
                    }

                    if (rooms[roomId].length < 2) {
                        rooms[roomId].push(ws);
                        console.log(`[Room ${roomId}] Client joined via *6 bypass. Total: ${rooms[roomId].length}`);
                        
                        ws.send(JSON.stringify({ type: 'JOINED', success: true, count: rooms[roomId].length }));
                        broadcastControl(roomId, ws, { type: 'PEER_CONNECTED' });
                    } else {
                        ws.send(JSON.stringify({ type: 'ERROR', message: 'Room is full' }));
                    }
                }
            } else {
                console.log(`[Audio *6] Packet size: ${message.length} bytes`);
                
                if (currentRoom && rooms[currentRoom]) {
                    rooms[currentRoom].forEach((client) => {
                        if (client !== ws && client.readyState === WebSocket.OPEN) {
                            client.send(message, { binary: true });
                        }
                    });
                }
            }
        } catch (e) {
            console.error('[Error] Invalid packet:', e.message);
        }
    });

    ws.on('close', () => {
        if (currentRoom && rooms[currentRoom]) {
            rooms[currentRoom] = rooms[currentRoom].filter((client) => client !== ws);
            console.log(`[Room ${currentRoom}] Client disconnected.`);
            broadcastControl(currentRoom, ws, { type: 'PEER_DISCONNECTED' });
            if (rooms[currentRoom].length === 0) {
                delete rooms[currentRoom];
            }
        }
    });
});

function broadcastControl(roomId, senderWs, payload) {
    if (rooms[roomId]) {
        rooms[roomId].forEach((client) => {
            if (client !== senderWs && client.readyState === WebSocket.OPEN) {
                client.send(JSON.stringify(payload));
            }
        });
    }
}