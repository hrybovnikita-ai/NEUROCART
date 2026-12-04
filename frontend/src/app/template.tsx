import PageTransition from "@/components/motion/PageTransition";

export default function Template({ children }: LayoutProps<"/">) {
  return <PageTransition>{children}</PageTransition>;
}