import { Component, type ComponentType, type ReactNode } from "react";
import { useCurrentFrame } from "@levi-putna/storyboard-core";

type Components = Record<string, ComponentType<Record<string, unknown>>>;

/**
 * Message shown on the stage in place of a clip that cannot render.
 */
function ClipError({ name, message }: { name: string; message: string }) {
  return (
    <div className="sb-clip-error" role="alert">
      <strong>{name}</strong>
      <span>{message}</span>
    </div>
  );
}

/**
 * Keeps a throwing component from taking the whole studio down. Retries when
 * `resetKey` changes, so scrubbing or editing props can recover it.
 */
export class ClipErrorBoundary extends Component<
  { name: string; resetKey: string; children: ReactNode },
  { error: string | null }
> {
  state: { error: string | null } = { error: null };

  static getDerivedStateFromError(error: unknown) {
    return { error: error instanceof Error ? error.message : String(error) };
  }

  componentDidUpdate(previous: { resetKey: string }) {
    if (this.state.error && previous.resetKey !== this.props.resetKey) {
      this.setState({ error: null });
    }
  }

  render() {
    if (this.state.error) {
      return <ClipError name={this.props.name} message={this.state.error} />;
    }
    return this.props.children;
  }
}

/**
 * Wrap every component for the studio. The renderer is left alone so a broken
 * component still fails a render.
 */
export function guardComponents({
  components,
  componentErrors,
}: {
  components: Components;
  componentErrors: Record<string, string>;
}): Components {
  const guarded: Components = {};

  for (const [name, Inner] of Object.entries(components)) {
    guarded[name] = function GuardedClip(props: Record<string, unknown>) {
      const frame = useCurrentFrame();
      return (
        <ClipErrorBoundary
          name={name}
          resetKey={`${frame}:${JSON.stringify(props)}`}
        >
          <Inner {...props} />
        </ClipErrorBoundary>
      );
    };
  }

  for (const [name, message] of Object.entries(componentErrors)) {
    guarded[name] = function MissingClip() {
      return <ClipError name={name} message={message} />;
    };
  }

  return guarded;
}
