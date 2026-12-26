// What Sereus needs that Hermes lacks. An entry file imports this before anything else, because
// libp2p chooses its crypto once, when it is first loaded.
import '@serfab/cadre-rn/polyfills';
import '@serfab/cadre-rn/polyfills/native-crypto';
import '@serfab/cadre-rn/boot-check';
