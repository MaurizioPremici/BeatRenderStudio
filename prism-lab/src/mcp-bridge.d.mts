import type { AppContext, AspectMode, ViewState } from './app';
import type { EffectDef } from './effects/types';
import type { Preset } from './state/types';
import type { ExportOptions } from './ui/exportDialog';
import type { Settings as AutopilotSettings } from './ui/autopilotPanel';
export interface PrismMCPHooks {
 catalog: EffectDef[];
 getPresets: () => Preset[];
 applyPreset: (preset: Preset) => void;
 savePreset: (name:string) => Preset;
 renamePreset: (id:string,name:string) => void;
 deletePreset: (id:string) => void;
 autopilotSettings: () => AutopilotSettings;
 configureAutopilot: (patch:Partial<AutopilotSettings>) => void;
 setAspect: (aspect: AspectMode) => void;
 setResMode: (mode: ViewState['resMode']) => void;
 setBypass: (enabled: boolean) => void;
 loadProject: (file: File) => Promise<void>;
 refreshMedia: () => void;
 startRecording: (options: ExportOptions) => void;
 recordReport: () => Record<string, unknown> | null;
 recordingSupported: () => boolean;
 mp4Supported: () => boolean;
}
export function createPrismMCP(ctx: AppContext, hooks: PrismMCPHooks, options?: {session?:string}): {call(name:string,args?:Record<string,unknown>):Promise<unknown>;revision():string};
export function installPrismMCP(ctx: AppContext, hooks: PrismMCPHooks): void;
