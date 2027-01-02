---
title: "SRT and WebVTT converter"
description: "Convert subtitle files between SRT and WebVTT and shift all cues by a time offset."
type: "toolbox"
weight: 112
tool: "subtitle"
label: "SRT and WebVTT"
category: "dev"
engine: "extra"
---

## How do I delay subtitles by half a second?

Set the offset to `500` milliseconds. A negative value moves cues earlier. Keep the first cue at or after zero. After converting, compare any styled or positioned subtitles with the original file.
