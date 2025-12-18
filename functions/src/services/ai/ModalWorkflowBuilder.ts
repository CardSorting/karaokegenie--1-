/**
 * Creates ComfyUI workflow configurations for Modal API.
 * Centralizes all workflow definitions for image generation.
 */

export interface WorkflowConfig {
    prompt: string;
    width: number;
    height: number;
    seed?: number;
    steps?: number;
}

const DEFAULT_STEPS = 9;
const DEFAULT_CFG = 1.0;
const NEGATIVE_PROMPT = 'low quality, blurry, distorted, low resolution';

/**
 * Create a ComfyUI workflow for image generation.
 */
export function createImageWorkflow(config: WorkflowConfig): Record<string, any> {
    const { prompt, width, height, seed, steps = DEFAULT_STEPS } = config;
    const randomSeed = seed ?? Math.floor(Math.random() * 1000000000);

    return {
        "1": {
            "class_type": "UNETLoader",
            "inputs": {
                "unet_name": "z_image_turbo_bf16.safetensors",
                "weight_dtype": "default"
            }
        },
        "2": {
            "class_type": "CLIPLoader",
            "inputs": {
                "clip_name": "qwen_3_4b.safetensors",
                "type": "lumina2",
                "device": "default"
            }
        },
        "3": {
            "class_type": "VAELoader",
            "inputs": {
                "vae_name": "ae.safetensors"
            }
        },
        "4": {
            "class_type": "EmptySD3LatentImage",
            "inputs": {
                "width": width,
                "height": height,
                "batch_size": 1
            }
        },
        "5": {
            "class_type": "CLIPTextEncode",
            "inputs": {
                "clip": ["2", 0],
                "text": prompt
            }
        },
        "6": {
            "class_type": "CLIPTextEncode",
            "inputs": {
                "clip": ["2", 0],
                "text": NEGATIVE_PROMPT
            }
        },
        "7": {
            "class_type": "ModelSamplingAuraFlow",
            "inputs": {
                "model": ["1", 0],
                "shift": 3.0
            }
        },
        "8": {
            "class_type": "KSampler",
            "inputs": {
                "model": ["7", 0],
                "seed": randomSeed,
                "steps": steps,
                "cfg": DEFAULT_CFG,
                "sampler_name": "res_multistep",
                "scheduler": "simple",
                "denoise": 1.0,
                "positive": ["5", 0],
                "negative": ["6", 0],
                "latent_image": ["4", 0]
            }
        },
        "9": {
            "class_type": "VAEDecode",
            "inputs": {
                "samples": ["8", 0],
                "vae": ["3", 0]
            }
        },
        "10": {
            "class_type": "SaveImage",
            "inputs": {
                "images": ["9", 0],
                "filename_prefix": "DreamBeesAI"
            }
        }
    };
}

/**
 * Get image dimensions for a given aspect ratio.
 */
export function getImageDimensions(aspectRatio: string): { width: number; height: number } {
    switch (aspectRatio) {
        case '9:16':
            return { width: 768, height: 1344 };
        case '16:9':
            return { width: 1344, height: 768 };
        default:
            return { width: 1024, height: 1024 };
    }
}
