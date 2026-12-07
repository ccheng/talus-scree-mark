---
tags:
- cactus
- mirage
---

![Cactus Compute - Sub-50mb Super Intelligence For Consumer Devices](https://raw.githubusercontent.com/cactus-compute/cactus/main/assets/banner.svg)

# Mirage

A vision model for image understanding and structured extraction.

## Get started

```sh
pip install -U "cactus-compute[vision]"
```

```python
import cactus

print(cactus.Mirage().describe("photo.png"))
```

The package downloads and caches the engine and weights on first use.
This repository provides `mirage.cact`, `mirage.safetensors` and the model config.

- [Python API](https://cactuscompute.com/blog/needle-python-docs)
- [Runtime binaries and supported platforms](https://huggingface.co/Cactus-Compute/cactus)
- [Source code](https://github.com/cactus-compute/cactus)
