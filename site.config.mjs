// Site-wide text and links. Posts live in posts/*.md.
export default {
  url: 'https://ward-abdelhafez.github.io',
  title: 'Ward',
  author: 'Ward',
  github: 'https://github.com/ward-abdelhafez',
  lang: 'en',
  description: 'Notes on real-time biosignal DSP, hardware, and AI tools, by Ward.',
  // The first sentence is set as the home page heading.
  bio: [
    "I'm Ward, a biomedical engineer.",
    'I build real-time biosignal DSP, hardware, and AI tools, and write here about how they work.',
  ],
  projects: [
    {
      name: 'Bio-DSP',
      url: 'https://github.com/ward-abdelhafez/Bio-DSP',
      description: 'Zero-allocation real-time C++20/C99 biosignal DSP library for ECG, EMG, and EEG.',
    },
    {
      name: 'CMOB',
      url: 'https://github.com/ward-abdelhafez/CMOB',
      description: 'Multi-omics cancer classification with SoftPermutationMix (mHC-lite inspired).',
    },
  ],
};
