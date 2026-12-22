"""Pinned offline ONNX embedding runtime. No model-hub access during inference."""
import hashlib
import json
from pathlib import Path
import threading
import numpy as np
import onnxruntime as ort
from tokenizers import Tokenizer

ROOT = Path(__file__).resolve().parents[3]
MODELS = json.loads(Path(__file__).with_name('models.json').read_text(encoding='utf-8-sig'))


class Embedder:
    def __init__(self, name='e5-small'):
        if name not in MODELS:
            raise ValueError('Unknown pinned embedding model')
        self.meta, self.name = MODELS[name], name
        folder = ROOT/'.local-tools/knowledge-models'/name
        for file, digest in self.meta['files'].items():
            with (folder/Path(file).name).open('rb') as stream:
                if hashlib.file_digest(stream, 'sha256').hexdigest() != digest:
                    raise ValueError('Pinned embedding artifact integrity check failed')
        self.tokenizer = Tokenizer.from_file(str(folder/'tokenizer.json'))
        self.tokenizer.enable_truncation(max_length=self.meta['maxTokens'])
        self.tokenizer.enable_padding()
        options = ort.SessionOptions()
        options.intra_op_num_threads = 2
        options.inter_op_num_threads = 1
        options.execution_mode = ort.ExecutionMode.ORT_SEQUENTIAL
        path = next(folder/Path(f).name for f in self.meta['files'] if f.endswith('.onnx'))
        self.session = ort.InferenceSession(str(path), sess_options=options, providers=['CPUExecutionProvider'])
        self.lock = threading.Lock()

    @property
    def version(self):
        return self.name + ':' + self.meta['revision']

    def encode(self, texts, query=False):
        if not 1 <= len(texts) <= 8 or any(not isinstance(t, str) or not t.strip() or len(t)>4000 for t in texts):
            raise ValueError('Embedding input bound')
        prefix = ('query: ' if query else 'passage: ') if self.meta['prefix'] else ''
        with self.lock:
            batch = self.tokenizer.encode_batch([prefix+t for t in texts])
            # Detect truncation rather than silently treating omitted context as
            # fully embedded; chunks are sized again by actual token counts.
            if any(e.overflowing for e in batch):
                raise ValueError('Embedding token limit; use smaller structure-aware chunks')
            ids = np.array([e.ids for e in batch], dtype=np.int64)
            mask = np.array([e.attention_mask for e in batch], dtype=np.int64)
            values = {'input_ids': ids, 'attention_mask': mask,
                      'token_type_ids': np.zeros_like(ids)}
            output = self.session.run(None, {i.name: values[i.name] for i in self.session.get_inputs()})[0]
        if output.ndim == 3:
            output = (output * mask[..., None]).sum(1) / np.maximum(mask.sum(1, keepdims=True), 1)
        output = output / np.maximum(np.linalg.norm(output, axis=1, keepdims=True), 1e-12)
        if output.shape != (len(texts), 384) or not np.isfinite(output).all():
            raise ValueError('Invalid embedding result')
        return output.tolist()
