const MODAL_API_URL = (import.meta as any).env.VITE_MODAL_API_URL || "https://cardsorting--comfyui-api-v4-web.modal.run";

interface ComfyUIOutput {
    [prompt_id: string]: {
        outputs: {
            [node_id: string]: {
                images: Array<{
                    filename: string;
                    type: string;
                }>;
            };
        };
    };
}

/**
 * Standard SDXL Text-to-Image Workflow for ComfyUI
 * This is a minimal workflow that takes a prompt and produces an image.
 */
const createWorkflow = (prompt: string, width: number, height: number) => ({
    "3": {
        "inputs": {
            "seed": Math.floor(Math.random() * 1000000000),
            "steps": 20,
            "cfg": 8,
            "sampler_name": "euler",
            "scheduler": "normal",
            "denoise": 1,
            "model": ["4", 0],
            "positive": ["6", 0],
            "negative": ["7", 0],
            "latent_image": ["5", 0]
        },
        "class_type": "KSampler"
    },
    "4": {
        "inputs": {
            "checkpoint_name": "sd_xl_base_1.0.safetensors"
        },
        "class_type": "CheckpointLoaderSimple"
    },
    "5": {
        "inputs": {
            "width": width,
            "height": height,
            "batch_size": 1
        },
        "class_type": "EmptyLatentImage"
    },
    "6": {
        "inputs": {
            "text": prompt,
            "clip": ["4", 1]
        },
        "class_type": "CLIPTextEncode"
    },
    "7": {
        "inputs": {
            "text": "text, watermark, low quality, bad anatomy",
            "clip": ["4", 1]
        },
        "class_type": "CLIPTextEncode"
    },
    "8": {
        "inputs": {
            "samples": ["3", 0],
            "vae": ["4", 2]
        },
        "class_type": "VAEDecode"
    },
    "9": {
        "inputs": {
            "filename_prefix": "DreamBeesAI",
            "images": ["8", 0]
        },
        "class_type": "SaveImage"
    }
});

export const queuePrompt = async (promptText: string, aspectRatio: string): Promise<string> => {
    // Convert aspect ratio to dimensions
    // Defaulting to 1024 base for SDXL
    let width = 1024;
    let height = 1024;

    if (aspectRatio === '9:16') {
        width = 768;
        height = 1344;
    } else if (aspectRatio === '16:9') {
        width = 1344;
        height = 768;
    }

    const workflow = createWorkflow(promptText, width, height);

    const response = await fetch(`${MODAL_API_URL}/prompt`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: workflow })
    });

    if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Failed to queue prompt: ${errorText}`);
    }

    const data = await response.json();
    return data.prompt_id;
};

export const checkStatus = async (promptId: string): Promise<string | null> => {
    const response = await fetch(`${MODAL_API_URL}/history/${promptId}`);

    if (!response.ok) {
        throw new Error("Failed to check status");
    }

    const history: ComfyUIOutput = await response.json();

    if (history[promptId]) {
        const outputs = history[promptId].outputs;
        // Find the SaveImage node (usually node "9" in our workflow)
        for (const nodeId in outputs) {
            if (outputs[nodeId].images && outputs[nodeId].images.length > 0) {
                return outputs[nodeId].images[0].filename;
            }
        }
    }

    return null;
};

export const getOutputImageUrl = (filename: string): string => {
    return `${MODAL_API_URL}/outputs/${filename}`;
};

/**
 * Polls for the image until it's ready.
 */
export const generateImageWithModal = async (prompt: string, aspectRatio: string): Promise<string> => {
    console.log("Queuing prompt to Modal...");
    const promptId = await queuePrompt(prompt, aspectRatio);
    console.log(`Prompt queued. ID: ${promptId}`);

    let filename: string | null = null;
    let attempts = 0;
    const maxAttempts = 60; // 5 minutes with 5s delay

    while (!filename && attempts < maxAttempts) {
        attempts++;
        console.log(`Polling status (attempt ${attempts})...`);
        filename = await checkStatus(promptId);

        if (!filename) {
            await new Promise(resolve => setTimeout(resolve, 5000));
        }
    }

    if (!filename) {
        throw new Error("Timeout waiting for image generation");
    }

    const imageUrl = getOutputImageUrl(filename);
    console.log(`Image generated: ${imageUrl}`);

    // Return the direct URL or fetch and convert to base64 if needed by the UI
    // The current UI seems to expect a base64 or a valid URL.
    // Let's try returning the URL first as it's more efficient.
    return imageUrl;
};
