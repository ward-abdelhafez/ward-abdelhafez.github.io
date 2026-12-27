---
title: "Building Bio-DSP: Zero-Allocation Real-Time C++20 Biosignal DSP"
date: 2026-12-27
author: Ward
description: "A small MIT-licensed C++20 library, with a C99 API, for streaming ECG, EMG, and EEG processing on desktops and microcontrollers."
---

# Building Bio-DSP: Zero-Allocation Real-Time C++20 Biosignal DSP

I wanted to process ECG, EMG, and EEG one sample at a time, with the same code on a laptop and on a microcontroller. The existing options I looked at sat at two ends. MNE-CPP and BrainFlow are capable desktop stacks, but they are a lot to put on an ESP32. At the other end are small filter wrappers and single-algorithm implementations, which still leave you to write the rest of the pipeline. [Bio-DSP](https://github.com/ward-abdelhafez/Bio-DSP) is my attempt at something in between.

## What it does

The ECG pipeline is a Pan-Tompkins detector that reports R peaks, heart rate, RMSSD, and SDNN. Since v1.1.0, `hrv()` also computes RMSSD and SDNN without the intervals next to ectopic or misdetected beats (it is not suitable for atrial fibrillation), and `quality()` rates from 0 to 1 how far recent beats can be trusted. EMG goes through rectification, a 100 ms RMS envelope, and onset/offset detection. EEG computes absolute and relative band powers from delta to gamma over a sliding window. Since v1.2.0, `MultiEegPipeline` does this for several channels sampled together. On an emulated Cortex-M4F, 8 channels in float take 13.7 KB, where 8 separate pipelines took 99.8 KB in v1.1.0; it is C++ only for now. The slowest 256-sample float EEG step fell from 84,000 to 37,000 instructions. Each pipeline flags saturation, flatlines, and non-finite input.

## Memory and portability

The core is header-only C++20. All state lives inline in fixed-size arrays, and filter coefficients are computed once in `configure()`. The per-sample methods are `noexcept` and never touch the heap, and the headers build with `-fno-exceptions -fno-rtti`.

A thin C99 API exposes the same pipelines through opaque handles, which also makes it usable from Python via `ctypes`. C callers can supply their own memory for a handle, and a build option removes every allocating function. The default sample type is `double`, with `float` versions for chips without a double-precision FPU. On an emulated Cortex-M4F build, the ECG object takes 25.8 KB in double precision and 13.5 KB in single precision. Since v1.2.0, a `MaxFs` template parameter sizes each pipeline for the highest sample rate it needs to accept: a float ECG pipeline for 250 Hz takes 3.3 KB, and results do not change.

## Accuracy

In CI, the maximum absolute errors against SciPy and NumPy were 1.485e-14 for the Butterworth bandpass, 9.992e-16 and 6.661e-16 for the 50 Hz and 60 Hz notches, 4.291e-14 for the EMG envelope, and 3.638e-12 for EEG band powers.

Across all 48 records of the MIT-BIH Arrhythmia Database, the ECG detector reaches 99.67% sensitivity and 99.81% positive predictivity, matching beats within ±150 ms. The `float` pipeline misses and falsely detects exactly as many beats. The first version scored 98.86% and 95.02% on the same data, which is a good reminder that clean synthetic signals hide a lot.

## Speed

These are desktop measurements on an Intel Xeon virtual machine, as recorded in the README:

| Pipeline | C++ p50 | C++ samples/s | Python p50 | Python samples/s | Throughput ratio |
| --- | ---: | ---: | ---: | ---: | ---: |
| ECG | 68 ns | 8,420,000 | 35,461 ns | 26,173 | 322× |
| EMG | 64 ns | 10,212,000 | 35,387 ns | 26,273 | 389× |
| EEG (256-pt FFT, hop 128) | 41 ns | 10,291,000 | 498 ns | 1,131,680 | 9.1× |

This is not a like-for-like comparison. The Python baseline runs SciPy/NumPy sample by sample, and its ECG loop does filtering and integration only, without peak detection. The C++ medians also hide the expensive samples: an ECG beat takes about 995 ns and an EEG FFT hop about 2,823 ns (medians for those samples). Size a real-time budget from those.

## Building it with AI coding agents

I built Bio-DSP with two AI coding agents working through GitHub. Both followed the same `AGENTS.md` and `SPEC.md`, and CI ran the same checks on every change: warnings as errors, AddressSanitizer and UndefinedBehaviorSanitizer, a zero-allocation test, and the reference validations. The agents wrote code quickly, but the first MIT-BIH run and the later reviews still turned up real bugs. The shared tests are what made the collaboration workable.

Since [v1.2.1](https://github.com/ward-abdelhafez/Bio-DSP/releases/tag/v1.2.1), Bio-DSP also installs as an Arduino and PlatformIO library; the signal processing is the same as in v1.2.0. It is published in the [PlatformIO registry](https://registry.platformio.org/libraries/wfz/Bio-DSP) as `wfz/Bio-DSP` (`lib_deps = wfz/Bio-DSP@^1.2.1`), and Arduino has accepted it into its library list. Sketches use `#include <BioDSP.h>` and need C++20, so on ESP32 Espressif's Arduino core 3 or later. A new `heart_rate` example runs on a synthetic ECG, so it needs no sensor.

## What's next

The library builds for ESP32 and ESP32-S3, and its tests pass on emulated Cortex-M4F and Cortex-M7. It has not run on a real board yet. If you have one, `examples/board_benchmark` times every pipeline with synthetic input, no sensor needed, and I'd be glad to see the results. I'd also like to test the EMG and EEG pipelines on real recordings. Release notes: [v1.2.0](https://github.com/ward-abdelhafez/Bio-DSP/releases/tag/v1.2.0) and [v1.2.1](https://github.com/ward-abdelhafez/Bio-DSP/releases/tag/v1.2.1).

Bio-DSP is MIT-licensed and is not a medical device.

— Ward
