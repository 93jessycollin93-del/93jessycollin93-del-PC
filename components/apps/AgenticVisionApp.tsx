import React, { useState, useRef, useEffect } from 'react';
import { Eye, Upload, Image as ImageIcon, Crosshair, Sparkles, Loader2, Trash2, Clock, ChevronRight } from 'lucide-react';
import { getAiClient, MODEL_NAME } from '../../lib/gemini';

interface Anomaly {
    description: string;
    box_2d: [number, number, number, number]; // [ymin, xmin, ymax, xmax] 0-1000
}

interface ScanHistory {
    id: string;
    timestamp: number;
    imageSrc: string;
    prompt: string;
    analysis: string;
    anomalies: Anomaly[];
}

export const AgenticVisionApp: React.FC = () => {
    const [imageSrc, setImageSrc] = useState<string | null>(null);
    const [prompt, setPrompt] = useState('Analyze this image and detail all security or structural anomalies.');
    const [analysis, setAnalysis] = useState('Select an image and enter a prompt to begin Agentic Vision scanning...');
    const [anomalies, setAnomalies] = useState<Anomaly[]>([]);
    const [isScanning, setIsScanning] = useState(false);
    const [aspectRatio, setAspectRatio] = useState<number>(1);
    const [history, setHistory] = useState<ScanHistory[]>([]);
    const [showHistory, setShowHistory] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        const saved = localStorage.getItem('agentic_vision_history');
        if (saved) {
            try {
                setHistory(JSON.parse(saved));
            } catch (e) {
                console.error('Failed to parse history', e);
            }
        }
    }, []);

    const saveHistory = (newHistory: ScanHistory[]) => {
        setHistory(newHistory);
        localStorage.setItem('agentic_vision_history', JSON.stringify(newHistory.slice(0, 10))); // keep last 10
    };

    const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = (event) => {
                if (event.target?.result) {
                    setImageSrc(event.target.result as string);
                    setAnalysis('Image loaded. Ready for scan.');
                    setAnomalies([]);
                }
            };
            reader.readAsDataURL(file);
        }
    };

    const handleImageLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
        setAspectRatio(e.currentTarget.naturalWidth / e.currentTarget.naturalHeight);
    };

    const handleScan = async () => {
        if (!imageSrc || !prompt.trim()) return;
        setIsScanning(true);
        setAnomalies([]);
        setAnalysis('Initiating deep neural scan...\nExtracting visual features...\nWaiting for model response...');

        try {
            const ai = getAiClient();
            
            const base64Data = imageSrc.split(',')[1];
            const mimeType = imageSrc.split(',')[0].split(':')[1].split(';')[0];

            const systemInstruction = `You are a visual anomaly detector. 
Analyze the image based on the user's directive. 
You MUST respond strictly with a valid JSON object in the exact following format, without any markdown formatting or \`\`\`json blocks:
{
  "analysis": "Detailed text describing the overall analysis.",
  "anomalies": [
    {
      "description": "Short description of the anomaly",
      "box_2d": [ymin, xmin, ymax, xmax]
    }
  ]
}
The box_2d coordinates MUST be integers between 0 and 1000 representing the bounding box. If no anomalies are found, return an empty array for anomalies.`;

            const response = await ai.models.generateContent({
                model: MODEL_NAME,
                contents: [
                    systemInstruction,
                    prompt,
                    {
                        inlineData: {
                            data: base64Data,
                            mimeType: mimeType
                        }
                    }
                ]
            });

            let responseText = response.text || '';
            // Strip markdown block if model ignored the instruction
            if (responseText.startsWith('```json')) {
                responseText = responseText.replace(/```json\n?/, '').replace(/\n?```$/, '');
            } else if (responseText.startsWith('```')) {
                responseText = responseText.replace(/```\n?/, '').replace(/\n?```$/, '');
            }

            try {
                let cleanText = responseText.trim();
                if (cleanText.startsWith('```')) {
                    cleanText = cleanText.replace(/^```(?:json)?\n?/, '').replace(/\n?```$/, '').trim();
                }
                const data = JSON.parse(cleanText);
                setAnalysis(data.analysis || 'Scan completed.');
                setAnomalies(data.anomalies || []);

                const newScan: ScanHistory = {
                    id: Date.now().toString(),
                    timestamp: Date.now(),
                    imageSrc,
                    prompt,
                    analysis: data.analysis || 'Scan completed.',
                    anomalies: data.anomalies || []
                };
                saveHistory([newScan, ...history]);

            } catch (jsonError) {
                console.error("JSON Parse Error:", jsonError, "Raw response:", responseText);
                setAnalysis(responseText); // Fallback to raw text if parsing fails
                setAnomalies([]);
            }

        } catch (error: any) {
            console.error("Vision Error:", error);
            setAnalysis(`ERR: Scan failed. ${error.message}`);
        } finally {
            setIsScanning(false);
        }
    };

    const loadHistoryItem = (item: ScanHistory) => {
        setImageSrc(item.imageSrc);
        setPrompt(item.prompt);
        setAnalysis(item.analysis);
        setAnomalies(item.anomalies);
        setShowHistory(false);
    };

    const clearImage = () => {
        setImageSrc(null);
        setAnomalies([]);
        setAnalysis('Select an image and enter a prompt to begin Agentic Vision scanning...');
    };

    return (
        <div className="h-full w-full overflow-y-auto bg-zinc-950 p-6 flex flex-col items-center">
            <style>{`
                @keyframes scan-line {
                    0% { top: 0; }
                    50% { top: 100%; }
                    100% { top: 0; }
                }
                .animate-scan-line {
                    animation: scan-line 3s ease-in-out infinite;
                }
            `}</style>
            
            <div className="max-w-6xl mx-auto w-full grid grid-cols-1 lg:grid-cols-12 gap-6 h-[700px]">
                
                {/* Left Panel - Image Upload/Preview */}
                <div className="lg:col-span-7 bg-zinc-900 border border-zinc-800 rounded-2xl flex flex-col overflow-hidden shadow-2xl">
                    <div className="bg-zinc-950 border-b border-zinc-800 p-4 flex items-center justify-between">
                        <h4 className="font-bold text-sm text-white flex items-center gap-2">
                            <Eye size={16} className="text-cyan-400" />
                            Agentic Vision Scanner
                        </h4>
                        <div className="flex items-center gap-2">
                            {history.length > 0 && (
                                <button 
                                    onClick={() => setShowHistory(!showHistory)}
                                    className={`px-3 py-1.5 text-xs font-medium rounded-lg flex items-center gap-1.5 transition-colors ${showHistory ? 'bg-cyan-900/50 text-cyan-400 border border-cyan-800' : 'bg-zinc-800 text-zinc-400 hover:text-white border border-transparent hover:border-zinc-700'}`}
                                >
                                    <Clock size={14} />
                                    History ({history.length})
                                </button>
                            )}
                        </div>
                    </div>
                    
                    <div className="flex-1 p-6 flex flex-col items-center justify-center relative bg-black/20">
                        {showHistory ? (
                            <div className="absolute inset-0 z-20 bg-zinc-900/95 backdrop-blur-sm p-4 overflow-y-auto">
                                <div className="flex items-center justify-between mb-4">
                                    <h5 className="text-sm font-bold text-zinc-200">Recent Scans</h5>
                                    <button onClick={() => setShowHistory(false)} className="text-zinc-400 hover:text-white">
                                        <Trash2 size={16} className="hidden" /> {/* Keep spacing, use a close button instead */}
                                        <span className="text-xs">Close</span>
                                    </button>
                                </div>
                                <div className="grid grid-cols-2 gap-4">
                                    {history.map(item => (
                                        <div 
                                            key={item.id}
                                            onClick={() => loadHistoryItem(item)}
                                            className="bg-zinc-950 border border-zinc-800 hover:border-cyan-500/50 rounded-xl p-3 cursor-pointer group transition-all"
                                        >
                                            <div className="aspect-video bg-black rounded-lg mb-3 overflow-hidden flex items-center justify-center border border-zinc-800 group-hover:border-cyan-500/30">
                                                <img src={item.imageSrc} className="max-w-full max-h-full object-contain opacity-70 group-hover:opacity-100 transition-opacity" />
                                            </div>
                                            <p className="text-xs text-zinc-400 truncate mb-1">{new Date(item.timestamp).toLocaleString()}</p>
                                            <p className="text-xs font-medium text-zinc-200 truncate">{item.prompt}</p>
                                            <div className="mt-2 flex items-center gap-1">
                                                <span className="text-[10px] bg-cyan-900/30 text-cyan-400 px-2 py-0.5 rounded-full border border-cyan-800/50">
                                                    {item.anomalies.length} finding{item.anomalies.length !== 1 ? 's' : ''}
                                                </span>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        ) : null}

                        {imageSrc ? (
                            <div className="relative w-full h-full flex items-center justify-center group p-4">
                                <div className="relative max-w-full max-h-full shadow-2xl" style={{ aspectRatio }}>
                                    <img 
                                        src={imageSrc} 
                                        alt="Target" 
                                        onLoad={handleImageLoad}
                                        className="w-full h-full object-contain rounded-lg border border-zinc-700/50 relative z-10" 
                                    />
                                    
                                    {/* Bounding Box SVG Overlay */}
                                    {!isScanning && anomalies.length > 0 && (
                                        <svg 
                                            className="absolute inset-0 w-full h-full pointer-events-none z-20 overflow-visible" 
                                        >
                                            {anomalies.map((anomaly, idx) => {
                                                const [ymin, xmin, ymax, xmax] = anomaly.box_2d;
                                                return (
                                                    <g key={idx}>
                                                        <rect 
                                                            x={`${xmin / 10}%`} 
                                                            y={`${ymin / 10}%`} 
                                                            width={`${(xmax - xmin) / 10}%`} 
                                                            height={`${(ymax - ymin) / 10}%`} 
                                                            fill="rgba(6, 182, 212, 0.15)"
                                                            stroke="#06b6d4" 
                                                            strokeWidth="3"
                                                            className="drop-shadow-[0_0_8px_rgba(6,182,212,0.6)]"
                                                        />
                                                        {/* Label background */}
                                                        <rect 
                                                            x={`${xmin / 10}%`}
                                                            y={ymin > 40 ? `calc(${ymin / 10}% - 28px)` : `${ymin / 10}%`}
                                                            width="110"
                                                            height="24"
                                                            fill="rgba(0, 0, 0, 0.8)"
                                                            stroke="#06b6d4"
                                                            strokeWidth="1"
                                                            rx="4"
                                                        />
                                                        {/* Label text */}
                                                        <text 
                                                            x={`calc(${xmin / 10}% + 8px)`} 
                                                            y={ymin > 40 ? `calc(${ymin / 10}% - 11px)` : `calc(${ymin / 10}% + 16px)`}
                                                            fill="#22d3ee"
                                                            fontSize="12"
                                                            fontFamily="monospace"
                                                            fontWeight="bold"
                                                            className="drop-shadow-md"
                                                        >
                                                            [{idx + 1}] Finding
                                                        </text>
                                                    </g>
                                                );
                                            })}
                                        </svg>
                                    )}

                                    {/* Scanning Animation */}
                                    {isScanning && (
                                        <div className="absolute inset-0 bg-cyan-500/10 border-2 border-cyan-500 shadow-[0_0_30px_rgba(6,182,212,0.3)] rounded-lg pointer-events-none overflow-hidden z-30">
                                            <div className="w-full h-1 bg-cyan-400 absolute top-0 animate-scan-line shadow-[0_0_15px_2px_#22d3ee]"></div>
                                            <div className="w-full h-24 bg-gradient-to-b from-cyan-400/0 via-cyan-400/10 to-cyan-400/40 absolute top-0 animate-scan-line -translate-y-full"></div>
                                            <div className="absolute inset-0 flex items-center justify-center">
                                                <Crosshair size={64} className="text-cyan-400 animate-pulse opacity-40" />
                                            </div>
                                        </div>
                                    )}
                                </div>
                                <button 
                                    onClick={clearImage}
                                    className="absolute top-2 right-2 bg-black/60 hover:bg-black p-2 rounded-md text-white opacity-0 group-hover:opacity-100 transition-opacity z-40 backdrop-blur-md border border-white/10"
                                >
                                    <Trash2 size={16} />
                                </button>
                            </div>
                        ) : (
                            <div 
                                onClick={() => fileInputRef.current?.click()}
                                className="w-full max-w-md aspect-square border-2 border-dashed border-zinc-700 hover:border-cyan-500/50 rounded-2xl flex flex-col items-center justify-center text-zinc-500 hover:text-cyan-400 cursor-pointer transition-all bg-zinc-950/50 hover:bg-cyan-950/10 group"
                            >
                                <div className="bg-zinc-900 p-6 rounded-full group-hover:scale-110 transition-transform duration-300 shadow-xl mb-6">
                                    <Upload size={32} className="opacity-80" />
                                </div>
                                <p className="font-bold text-zinc-300">Upload Target Image</p>
                                <p className="text-xs mt-2 text-zinc-600">JPEG, PNG, WEBP supported</p>
                            </div>
                        )}
                        <input 
                            type="file" 
                            accept="image/*" 
                            className="hidden" 
                            ref={fileInputRef} 
                            onChange={handleImageUpload}
                        />
                    </div>
                </div>

                {/* Right Panel - Analysis & Control */}
                <div className="lg:col-span-5 flex flex-col gap-6">
                    <div className="bg-zinc-900 border border-zinc-800 rounded-2xl flex flex-col p-5 shadow-2xl">
                        <div className="space-y-2 mb-5">
                            <label className="text-xs font-mono uppercase text-cyan-500/70 font-bold tracking-wider flex items-center gap-2">
                                <Sparkles size={12} />
                                Scan Directive
                            </label>
                            <textarea 
                                value={prompt}
                                onChange={e => setPrompt(e.target.value)}
                                rows={3}
                                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl p-3 text-sm text-zinc-200 focus:outline-none focus:border-cyan-500/50 focus:ring-1 focus:ring-cyan-500/50 font-sans resize-none transition-all placeholder:text-zinc-700 shadow-inner"
                                placeholder="Enter analysis instructions..."
                            />
                        </div>
                        <button 
                            onClick={handleScan}
                            disabled={isScanning || !imageSrc || !prompt.trim()}
                            className="w-full py-3.5 bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 disabled:hover:bg-cyan-600 text-white font-bold text-sm rounded-xl flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(6,182,212,0.15)] hover:shadow-[0_0_25px_rgba(6,182,212,0.3)] transition-all disabled:shadow-none"
                        >
                            {isScanning ? <Loader2 className="animate-spin" size={18} /> : <Sparkles size={18} />}
                            <span>{isScanning ? 'Executing Deep Scan...' : 'Initiate Analysis'}</span>
                        </button>
                    </div>

                    <div className="bg-zinc-950 border border-zinc-800 rounded-2xl flex-1 p-5 flex flex-col shadow-xl min-h-0">
                        <h5 className="text-[10px] font-bold font-mono text-zinc-500 uppercase tracking-wider mb-3 flex items-center justify-between">
                            <span>Diagnostic Output</span>
                            {anomalies.length > 0 && (
                                <span className="text-cyan-400 bg-cyan-950/50 px-2 py-0.5 rounded border border-cyan-900/50">
                                    {anomalies.length} Anomal{anomalies.length === 1 ? 'y' : 'ies'} Detected
                                </span>
                            )}
                        </h5>
                        
                        <div className="flex-1 flex flex-col min-h-0 bg-black/40 border border-zinc-800/60 rounded-xl overflow-hidden shadow-inner relative">
                            {/* Terminal-like header */}
                            <div className="bg-zinc-900/80 border-b border-zinc-800/60 px-3 py-1.5 flex items-center gap-2 sticky top-0 z-10">
                                <div className="w-2.5 h-2.5 rounded-full bg-rose-500/80"></div>
                                <div className="w-2.5 h-2.5 rounded-full bg-amber-500/80"></div>
                                <div className="w-2.5 h-2.5 rounded-full bg-emerald-500/80"></div>
                                <span className="text-[9px] font-mono text-zinc-500 ml-2 tracking-widest">syslog.out</span>
                            </div>
                            
                            <div className="p-4 overflow-y-auto flex-1 font-mono text-xs text-cyan-100/90 whitespace-pre-wrap leading-relaxed">
                                {isScanning ? (
                                    <div className="animate-pulse flex flex-col gap-2">
                                        <div className="h-2 w-3/4 bg-cyan-900/30 rounded"></div>
                                        <div className="h-2 w-1/2 bg-cyan-900/30 rounded"></div>
                                        <div className="h-2 w-5/6 bg-cyan-900/30 rounded"></div>
                                    </div>
                                ) : (
                                    <>
                                        <div className="mb-6">{analysis}</div>
                                        
                                        {anomalies.length > 0 && (
                                            <div className="mt-4 border-t border-zinc-800/60 pt-4">
                                                <h6 className="text-cyan-400 mb-3 uppercase text-[10px] tracking-wider font-bold">Detected Signatures:</h6>
                                                <ul className="space-y-3">
                                                    {anomalies.map((anomaly, idx) => (
                                                        <li key={idx} className="flex gap-3 text-zinc-300">
                                                            <span className="text-cyan-500 font-bold shrink-0">[{idx + 1}]</span>
                                                            <div className="flex flex-col">
                                                                <span className="text-cyan-100">{anomaly.description}</span>
                                                                <span className="text-[9px] text-zinc-600 mt-0.5">LOC: {anomaly.box_2d.join(', ')}</span>
                                                            </div>
                                                        </li>
                                                    ))}
                                                </ul>
                                            </div>
                                        )}
                                    </>
                                )}
                            </div>
                        </div>
                    </div>
                </div>

            </div>
        </div>
    );
};
