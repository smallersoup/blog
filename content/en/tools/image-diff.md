---
title: "Image comparison"
description: "Compare two pictures side by side, blend them with an opacity slider or highlight pixel differences."
type: "toolbox"
weight: 25
tool: "image-diff"
label: "Image comparison"
category: "compare"
engine: "image-compare"
---

## How can I spot a layout shift?

Choose screenshots taken at the same size. Switch to Overlay and vary the opacity of the right image. Doubled edges reveal movement. Pixel diff highlights changed areas and lets you download the difference image.

## Why is almost every pixel different?

The tool aligns the top left corners. Cropping, scaling or saving one image with lossy compression can change many pixels. Try matching the dimensions and using PNG for both screenshots.
