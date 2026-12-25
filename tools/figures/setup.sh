#!/bin/bash
# Everything needed to make figures, on a fresh Ubuntu machine without a GPU.
# About 9 GB of disk (7.5 of it the TripoSG weights, MIT licence).
set -e
export HF_HUB_DISABLE_XET=1  # the plain download works through more networks
apt-get install -y -q libopengl0 libgl1 >/dev/null || sudo apt-get install -y -q libopengl0 libgl1 >/dev/null
export HH_ML=${HH_ML:-$HOME/ml} HH_TRIPOSG=${HH_TRIPOSG:-$HOME/TripoSG}
[ -d "$HH_ML" ] || python3 -m venv "$HH_ML" || uv venv --seed "$HH_ML"
"$HH_ML/bin/python" -m pip install -q torch==2.16.0 torchvision==0.29.2 --index-url https://download.pytorch.org/whl/cpu \
  || "$HH_ML/bin/python" -m pip install -q torch==2.16.0 torchvision==0.29.2
"$HH_ML/bin/python" -m pip install -q accelerate==1.16.0 diffusers==0.32.2 einops==0.8.2 huggingface_hub==0.36.2 \
  jaxtyping==0.3.11 omegaconf==2.4.0 opencv-python-headless==5.1.0.95 peft==0.22.0 pymeshlab==2025.7.post1 \
  scikit-image==0.26.0 scipy==1.18.1 transformers==4.49.0 trimesh==5.2.6 typeguard==4.7.0 spandrel==0.4.2
[ -d "$HH_TRIPOSG" ] || git clone -q https://github.com/VAST-AI-Research/TripoSG "$HH_TRIPOSG"
git -C "$HH_TRIPOSG" checkout -q a2fce33522cebc080247ad35ab811aeeedc19581
"$HH_ML/bin/python" -c "from huggingface_hub import snapshot_download as d; d('VAST-AI/TripoSG', local_dir='$HH_TRIPOSG/w')"
npx --yes gltfpack -h >/dev/null 2>&1 || true
echo ready
