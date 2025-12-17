# ComfyUI Modal API Usage Guide

This guide explains how to interact with the ComfyUI API deployed on Modal.

## Base URL
The API is available at:
`https://cardsorting--comfyui-api-v4-web.modal.run`

---

## 1. Queue a Prompt
Submit a ComfyUI workflow for execution.

**Endpoint:** `POST /prompt`

**Request Body:**
```json
{
  "prompt": { ... your_comfyui_workflow_json ... },
  "client_id": "optional_unique_client_identifier"
}
```

**Response:**
```json
{
  "prompt_id": "uuid-string",
  "number": 1,
  "valid": true,
  "message": "Workflow queued. Use GET /history/{prompt_id} to check status."
}
```

---

## 2. Check Execution History/Status
Retrieve the status and outputs of a specific prompt.

**Endpoint:** `GET /history/{prompt_id}`

**Response:**
When complete, returns the history object containing execution details and output filenames.
```json
{
  "prompt_id": {
    "outputs": {
      "node_id": {
        "images": [{"filename": "output_00001_.png", "type": "output"}]
      }
    },
    ...
  }
}
```

---

## 3. Download Outputs
Retrieve a generated image file.

**Endpoint:** `GET /outputs/{filename}`

**Note:** In the current deployment, `/outputs` is an ephemeral container directory. To persist these, add a Modal Volume to the `/outputs` path.

---

## 4. Download Models
Trigger a model download from Civitai or HuggingFace.

**Endpoint:** `POST /models/download`

**Request Body:**
```json
{
  "url": "https://huggingface.co/...",
  "model_type": "checkpoints",
  "filename": "optional_name.safetensors",
  "subfolder": "optional_subfolder"
}
```

---

## Example Python Script

```python
import requests
import json
import time

API_URL = "https://cardsorting--comfyui-api-v4-web.modal.run"

def run_workflow(workflow_path):
    with open(workflow_path, "r") as f:
        workflow = json.load(f)

    # 1. Queue the prompt
    print("Queuing prompt...")
    response = requests.post(f"{API_URL}/prompt", json={"prompt": workflow})
    prompt_id = response.json().get("prompt_id")
    print(f"Prompt ID: {prompt_id}")

    # 2. Wait for completion
    while True:
        response = requests.get(f"{API_URL}/history/{prompt_id}")
        history = response.json()
        if prompt_id in history:
            print("Execution finished!")
            outputs = history[prompt_id].get("outputs", {})
            for node_id, node_output in outputs.items():
                if "images" in node_output:
                    return node_output["images"][0]["filename"]
        
        print("Processing...")
        time.sleep(5)

if __name__ == "__main__":
    filename = run_workflow("test_workflow.json")
    print(f"Generated: {filename}")
```
